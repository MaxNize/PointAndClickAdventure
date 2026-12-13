// Gegenstände nach Typ (Asset-Vertrag: Gegenstand, Ordner nach Typ). Der Testinhalt entsteht hier im Test: Spiel und
// Figuren aus e2e/fixtures/content, dazu ein eigener Raum mit Gegenständen an den drei Orten.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { classifyPath } from "./paths.ts";
import { referenceErrors } from "./references.ts";
import { validateContent } from "./validate.ts";

const FIXTURE = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const ROOM_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080"><g id="layer-background"><rect width="1920" height="1080" fill="#ccc"/></g></svg>';

const item = (id, type) => ({ schemaVersion: 1, id, name: id, description: "Test.", type, ...(type === "quest" ? { maxCount: 1 } : {}) });
const placement = (id, x) => ({ item: id, x, y: 900, walkTo: { x, y: 950 } });
const room = (ids) => ({
  schemaVersion: 1, id: "lager", name: "Lager",
  walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
  depth: { far: { y: 700, scale: 0.6 }, near: { y: 1060, scale: 1 } },
  spawns: { start: { x: 300, y: 950, facing: "right" } },
  items: ids.map((id, i) => placement(id, 400 + 300 * i)),
});

/** Gegenstand mit item.json, icon.svg und world.svg unter `dir` (relativ zu content/items/). */
function withItem(files, dir, def) {
  const base = `content/items/${dir}`;
  files[`${base}/item.json`] = def;
  files[`${base}/icon.svg`] = FIXTURE["content/items/kugel/icon.svg"];
  files[`${base}/world.svg`] = FIXTURE["content/items/kugel/world.svg"];
  return files;
}

/** Spiel, Figuren und Raum `lager`, der die Gegenstände `ids` platziert. Noch ohne Gegenstände. */
function content(ids) {
  const files = { "content/game.json": { ...FIXTURE["content/game.json"], startRoom: "lager" } };
  for (const [file, data] of Object.entries(FIXTURE)) if (file.startsWith("content/characters/")) files[file] = data;
  files["content/rooms/lager/room.json"] = room(ids);
  files["content/rooms/lager/room.svg"] = ROOM_SVG;
  return files;
}

const THREE = () => {
  const files = content(["stein", "schluessel", "dampf"]);
  withItem(files, "stein", item("stein", "quest"));
  withItem(files, "quest/schluessel", item("schluessel", "quest"));
  return withItem(files, "alchemie/dampf", item("dampf", "alchemie"));
};
const codes = (errors) => errors.map((e) => `${e.code} ${e.file}`);

test("FA-G-12: je 1 Gegenstand unter items/<id>/, items/quest/<id>/ und items/alchemie/<id>/ ergibt 3 Gegenstände, 0 Fehler", () => {
  const { content: index, errors } = validateContent(THREE());
  assert.deepEqual(errors, []);
  assert.equal(index.items.size, 3);
  assert.deepEqual([...index.items.keys()].sort(), ["dampf", "schluessel", "stein"]);
  assert.equal(index.items.get("schluessel")?.file, "content/items/quest/schluessel/item.json");
  assert.match(index.items.get("dampf")?.worldSvg ?? "", /data-part="anchor"/);
  assert.match(index.items.get("dampf")?.iconSvg ?? "", /viewBox="0 0 128 128"/);
});

test("FA-G-12: ein Raum, der alle 3 per ID platziert, besteht die Verweisprüfung mit 0 Fehlern", () => {
  const { content: index } = validateContent(THREE());
  assert.deepEqual(index.rooms.get("lager")?.def.items?.map((p) => p.item), ["stein", "schluessel", "dampf"]);
  assert.deepEqual(referenceErrors(index), []);
});

test("FA-G-12: eine item.json direkt in items/quest/ oder items/alchemie/ ergibt genau 1 Fehler content.unknown-file", () => {
  for (const folder of ["quest", "alchemie"]) {
    const files = THREE();
    files[`content/items/${folder}/item.json`] = item(folder, folder);
    assert.deepEqual(codes(validateContent(files).errors), [`content.unknown-file content/items/${folder}/item.json`], folder);
  }
});

const mismatch = (errors) => errors.filter((e) => e.code === "item.type-folder-mismatch").map((e) => e.file);

test("FA-G-13: Questgegenstand unter items/alchemie/ und Alchemiegegenstand unter items/quest/ ergeben je genau 1 Fehler item.type-folder-mismatch", () => {
  const files = content(["schluessel", "dampf"]);
  withItem(files, "alchemie/schluessel", item("schluessel", "quest"));
  withItem(files, "quest/dampf", item("dampf", "alchemie"));
  const { errors } = validateContent(files);
  assert.deepEqual(mismatch(errors), ["content/items/alchemie/schluessel/item.json", "content/items/quest/dampf/item.json"]);
  assert.deepEqual(codes(errors), ["item.type-folder-mismatch content/items/alchemie/schluessel/item.json", "item.type-folder-mismatch content/items/quest/dampf/item.json"]);
});

test("FA-G-13: Gegenstände beider Typen unter items/<id>/ ergeben 0 Fehler item.type-folder-mismatch", () => {
  const files = content(["stein", "dampf"]);
  withItem(files, "stein", item("stein", "quest"));
  withItem(files, "dampf", item("dampf", "alchemie"));
  const { errors } = validateContent(files);
  assert.deepEqual(mismatch(errors), []);
  assert.deepEqual(errors, []);
});

test("FA-G-13: passender Typordner ergibt 0 Fehler item.type-folder-mismatch", () => {
  assert.deepEqual(mismatch(validateContent(THREE()).errors), []);
});

const PLACES = { flach: "", quest: "quest/", alchemie: "alchemie/" };
const typeOf = (place) => (place === "alchemie" ? "alchemie" : "quest");

test("FA-G-14: je Paar der 3 Orte genau 1 Fehler item.id-duplicate, die Meldung nennt beide Pfade", () => {
  const pairs = [["flach", "quest"], ["flach", "alchemie"], ["quest", "alchemie"]];
  for (const [a, b] of pairs) {
    const files = content(["kiesel"]);
    // Typ passend zum Ort, damit nur die ID-Prüfung anschlägt.
    withItem(files, `${PLACES[a]}kiesel`, item("kiesel", typeOf(a)));
    withItem(files, `${PLACES[b]}kiesel`, item("kiesel", typeOf(b)));
    const dup = validateContent(files).errors.filter((e) => e.code === "item.id-duplicate");
    assert.equal(dup.length, 1, `${a}/${b}`);
    for (const place of [a, b]) assert.ok(dup[0].message.includes(`content/items/${PLACES[place]}kiesel/item.json`), `${a}/${b}: ${place}`);
  }
});

test("FA-G-14: verschiedene IDs an allen 3 Orten ergeben 0 Fehler item.id-duplicate", () => {
  const { errors } = validateContent(THREE());
  assert.deepEqual(errors.filter((e) => e.code === "item.id-duplicate"), []);
  assert.deepEqual(errors, []);
});

test("FA-G-14: die doppelte Datei überschreibt den zuerst geladenen Gegenstand nicht", () => {
  const files = content(["kiesel"]);
  withItem(files, "kiesel", { ...item("kiesel", "quest"), name: "flach" });
  withItem(files, "quest/kiesel", { ...item("kiesel", "quest"), name: "im Typordner" });
  const { content: index, errors } = validateContent(files);
  assert.deepEqual(codes(errors), ["item.id-duplicate content/items/quest/kiesel/item.json"]);
  assert.equal(index.items.get("kiesel")?.def.name, "flach");
});

test("FA-G-12: Pfade im Typordner werden mit Typordner zugeordnet, flache ohne", () => {
  assert.deepEqual(classifyPath("content/items/quest/schluessel/item.json"), { kind: "item", id: "schluessel", folder: "quest" });
  assert.deepEqual(classifyPath("content/items/alchemie/dampf/world.svg"), { kind: "itemWorld", id: "dampf", folder: "alchemie" });
  assert.deepEqual(classifyPath("content/items/alchemie/dampf/icon.svg"), { kind: "itemIcon", id: "dampf", folder: "alchemie" });
  assert.deepEqual(classifyPath("content/items/stein/item.json"), { kind: "item", id: "stein" });
  assert.deepEqual(classifyPath("content/items/werkzeug/hammer/item.json"), { kind: "unknown" });
  assert.deepEqual(classifyPath("content/items/quest/item.json"), { kind: "unknown" });
});

test("FA-G-12: der Punkt vor der Dateiendung ist maskiert, ein anderes Zeichen an seiner Stelle ergibt unknown", () => {
  const paths = [
    "content/items/quest/schluessel/itemXjson",
    "content/items/alchemie/dampf/worldXsvg",
    "content/items/alchemie/dampf/iconXsvg",
    "content/items/stein/itemXjson",
    "content/rooms/halle/roomXjson",
    "content/rooms/halle/roomXsvg",
    "content/characters/lehrling/characterXjson",
    "content/characters/lehrling/characterXsvg",
    "content/characters/lehrling/animationsXjson",
    "content/dialogs/begruessungXjson",
    "content/cutscenes/introXjson",
  ];
  for (const p of paths) assert.deepEqual(classifyPath(p), { kind: "unknown" }, p);
});

test("FA-G-12: quest und alchemie sind als Gegenstands-ID nicht möglich, weder flach noch im Typordner", () => {
  for (const folder of ["quest", "alchemie"])
    for (const id of ["quest", "alchemie"]) {
      const file = `content/items/${folder}/${id}/item.json`;
      assert.deepEqual(classifyPath(file), { kind: "unknown" }, file);
      const files = THREE();
      withItem(files, `${folder}/${id}`, item(id, folder));
      const unknown = validateContent(files).errors.filter((e) => e.code === "content.unknown-file").map((e) => e.file);
      assert.ok(unknown.includes(file), file);
    }
  // Flach ist `items/quest/item.json` der Typordner selbst, siehe Test oben.
  assert.deepEqual(classifyPath("content/items/quest/item.json"), { kind: "unknown" });
});
