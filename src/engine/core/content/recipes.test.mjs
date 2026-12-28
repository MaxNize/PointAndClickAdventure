// Tests für Rezepte im Inhalt (FA-G-01, FA-G-03, FA-G-05, FA-G-11): Schema, Laden, Verweise und je Prüfcode ein
// Fall, der ihn auslöst, und einer daneben, der es nicht tut.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { contentGraph } from "./graph.ts";
import { validateContent } from "./validate.ts";
import { withoutScale } from "./withoutScale.mjs";

const FIXTURE = path.join(repoRoot(), "e2e", "fixtures", "content");
const ROOM = "content/rooms/testraum/room.json";
const file = (id) => `content/recipes/${id}.json`;
const recipe = (id, extra = {}) => ({
  schemaVersion: 1, id, name: "Trank", result: "trank", unlockedBy: "kiste-offen", ingredients: ["Wasser"],
  summary: "Löscht den Durst.", page: 1, ...extra,
});

/** Testraum ohne eigene Rezepte und ohne Waage, mit zwei Alchemiegegenständen, einem Questgegenstand und `recipes`. Das Flag `kiste-offen` setzt die Kiste. */
function withRecipes(...recipes) {
  const files = withoutScale(readContent(FIXTURE).files);
  for (const name of Object.keys(files)) if (/^content\/(recipes|items\/(leim|salbe))\//.test(name)) delete files[name];
  const icon = files["content/items/kugel/icon.svg"];
  for (const [id, type] of [["trank", { type: "alchemie" }], ["leim", { type: "alchemie" }], ["siegel", { type: "quest", maxCount: 1 }]]) {
    files[`content/items/${id}/item.json`] = { schemaVersion: 1, id, name: id, description: "Ein Ding.", ...type };
    files[`content/items/${id}/icon.svg`] = icon;
  }
  for (const r of recipes) files[file(r.id)] = r;
  return structuredClone(files);
}
const found = (files) => validateContent(files).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
const codes = (files) => validateContent(files).errors.map((e) => `${e.code} ${e.file}`);

test("FA-G-01: ein gültiges Rezept wird geladen, mit und ohne Randnotiz, 0 Fehler", () => {
  const { content, errors } = validateContent(withRecipes(recipe("trank"), recipe("leim", { result: "leim", page: 2, note: "Warm verarbeiten." })));
  assert.deepEqual(errors, []);
  assert.deepEqual([...content.recipes.keys()], ["leim", "trank"]);
  assert.equal(content.recipes.get("trank").def.summary, "Löscht den Durst.");
  assert.equal(content.recipes.get("trank").file, file("trank"));
});

test("FA-G-11: jedes fehlende Pflichtfeld eines Rezepts wird mit content.schema abgelehnt, das Rezept fehlt dann", () => {
  for (const field of ["schemaVersion", "id", "name", "result", "unlockedBy", "ingredients", "summary", "page"]) {
    const broken = recipe("trank");
    delete broken[field];
    const files = withRecipes();
    files[file("trank")] = broken;
    const { content, errors } = validateContent(files);
    assert.deepEqual(errors.map((e) => e.code), ["content.schema"], field);
    assert.match(errors[0].message, new RegExp(`^${field}: `));
    assert.equal(content.recipes.size, 0);
  }
});

test("FA-G-11: Texte bis zur Höchstlänge sind gültig, 1 Zeichen mehr, leere Listen und unbekannte Felder nicht", () => {
  const long = (n) => "x".repeat(n);
  assert.deepEqual(found(withRecipes(recipe("trank", { page: 40 }))), []);
  const atLimit = { name: long(24), summary: long(80), note: long(60), ingredients: [long(28), "b", "c", "d"] };
  assert.deepEqual(found(withRecipes(recipe("trank", atLimit))), []);
  for (const extra of [
    { name: long(25) }, { summary: long(81) }, { summary: "" }, { note: long(61) }, { ingredients: [long(29)] },
    { ingredients: [] }, { ingredients: ["a", "b", "c", "d", "e"] }, { page: 0 }, { page: 1.5 }, { page: 41 }, { minigame: "kessel" },
  ]) assert.deepEqual(codes(withRecipes(recipe("trank", extra))), [`content.schema ${file("trank")}`], JSON.stringify(extra).slice(0, 40));
});

test("FA-G-01: unbekanntes Ergebnis und nie gesetzter Meilenstein werden gemeldet", () => {
  assert.deepEqual(found(withRecipes(recipe("trank", { result: "fehlt", unlockedBy: "nie-gesetzt" }))), [
    `content.ref-missing ${file("trank")} result: Gegenstand „fehlt“ gibt es nicht`,
    `content.flag-never-set ${file("trank")} unlockedBy: Flag „nie-gesetzt“ wird nirgends gesetzt`,
  ]);
});

test("FA-G-05: Rezept für einen Questgegenstand ergibt genau 1 Fehler recipe.result-quest", () => {
  assert.deepEqual(codes(withRecipes(recipe("trank", { result: "siegel" }))), [`recipe.result-quest ${file("trank")}`]);
});

test("FA-G-01: zwei Rezepte für ein Ergebnis oder auf einer Seite: je genau 1 Fehler, die Meldung nennt beide Dateien", () => {
  const [result, ...restResult] = found(withRecipes(recipe("a"), recipe("b", { page: 2 })));
  assert.deepEqual(restResult, []);
  assert.equal(result, `recipe.result-duplicate ${file("b")} result: „trank“ erzeugt schon ${file("a")}`);
  const [page, ...restPage] = found(withRecipes(recipe("a"), recipe("b", { result: "leim" })));
  assert.deepEqual(restPage, []);
  assert.equal(page, `recipe.page-duplicate ${file("b")} page: Seite 1 belegt schon ${file("a")}`);
});

test("FA-G-03: clearFlag auf einen Meilenstein ergibt genau 1 Fehler je Fundstelle, auf ein anderes Flag 0", () => {
  const files = withRecipes(recipe("trank"), recipe("leim", { result: "leim", page: 2 }));
  const clear = (flag) => {
    files[ROOM].hotspots["hotspot-kiste"].verbs.look = [{ type: "clearFlag", flag }];
    return found(files);
  };
  assert.deepEqual(clear("anderes"), []);
  assert.deepEqual(clear("kiste-offen"), [
    `recipe.unlock-cleared ${ROOM} hotspots.hotspot-kiste.verbs.look.0: clearFlag löscht „kiste-offen“, den Meilenstein für „leim“, „trank“`,
  ]);
});

test("FA-G-01: der Inhaltsgraph führt das Rezept als Herkunft des Gegenstands und als Leser des Meilensteins", () => {
  const graph = contentGraph(validateContent(withRecipes(recipe("trank"))).content);
  assert.deepEqual(graph.items.trank.set, [{ file: file("trank"), where: "result", use: "craft" }]);
  assert.ok(graph.flags["kiste-offen"].read.some((s) => s.file === file("trank") && s.where === "unlockedBy"));
});
