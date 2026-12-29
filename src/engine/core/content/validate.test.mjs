// Tests des Content-Validators (NF-V-01): Verweise, Flags und Dialoge über Dateien hinweg, dazu der Befehl.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { MAX_FACTS, trappedNodes } from "./dialogExit.ts";
import { withoutScale } from "./withoutScale.mjs";
import { validateContent } from "./validate.ts";

const ROOT = repoRoot();
const FIXTURE = path.join(ROOT, "e2e", "fixtures", "content");
const fixture = () => structuredClone(readContent(FIXTURE).files);
const ROOM = "content/rooms/testraum/room.json";
const say = (text) => ({ type: "say", text });
const found = (files) => validateContent(files).errors.map((e) => `${e.code} ${e.file} ${e.message}`);

const dialog = (nodes, start = "a") => ({ schemaVersion: 1, id: "d", start, nodes });
const node = (options) => ({ lines: [{ speaker: "player", text: "…" }], ...(options ? { options } : {}) });

test("NF-V-01: der Testraum besteht den Validator mit 0 Fehlern", () => {
  assert.deepEqual(found(fixture()), []);
});

test("NF-V-01: Verweise auf fehlende Räume, Figuren, Gegenstände, Dialoge und Sequenzen werden gemeldet", () => {
  const files = fixture();
  files[ROOM].hotspots["hotspot-kiste"].verbs.use = [
    { type: "changeRoom", room: "keller", spawn: "start" },
    { type: "if", cond: { hasItem: "schluessel" }, then: [{ type: "startDialog", dialog: "fehlt" }] },
    { type: "startCutscene", cutscene: "auch-fehlt" },
    { type: "say", speaker: "geist", text: "Buh." },
  ];
  assert.deepEqual(found(files), [
    `content.ref-missing ${ROOM} hotspots.hotspot-kiste.verbs.use.0: Raum „keller“ gibt es nicht`,
    `content.ref-missing ${ROOM} hotspots.hotspot-kiste.verbs.use.1.cond: Gegenstand „schluessel“ gibt es nicht`,
    `content.ref-missing ${ROOM} hotspots.hotspot-kiste.verbs.use.1.then.0: Dialog „fehlt“ gibt es nicht`,
    `content.ref-missing ${ROOM} hotspots.hotspot-kiste.verbs.use.2: Zwischensequenz „auch-fehlt“ gibt es nicht`,
    `content.ref-missing ${ROOM} hotspots.hotspot-kiste.verbs.use.3: Figur „geist“ gibt es nicht`,
  ]);
});

test("FA-E-47: Flags und Gegenstände in einer Mindestzahl zählen als gelesen", () => {
  const files = fixture();
  files[ROOM].hotspots["hotspot-kiste"].verbs.use = [
    { type: "if", cond: { atLeast: { count: 2, of: [{ flag: "nie-a" }, { hasItem: "schluessel" }, { not: { flag: "nie-b" } }] } }, then: [say("Zwei von drei.")] },
  ];
  const where = "hotspots.hotspot-kiste.verbs.use.0.cond";
  assert.deepEqual(found(files), [
    `content.ref-missing ${ROOM} ${where}: Gegenstand „schluessel“ gibt es nicht`,
    `content.flag-never-set ${ROOM} ${where}: Flag „nie-a“ wird nirgends gesetzt`,
    `content.flag-never-set ${ROOM} ${where}: Flag „nie-b“ wird nirgends gesetzt`,
  ]);
});

test("FA-E-48: ein Ersatzname, dessen Bedingung nie gilt, fällt auf, einer ohne Bedingung auch", () => {
  const files = fixture(), file = Object.keys(files).find((f) => f.endsWith("/character.json"));
  files[file].unknown = { name: "Blei", until: { flag: "nie" } };
  assert.deepEqual(found(files), [`content.flag-never-set ${file} unknown.until: Flag „nie“ wird nirgends gesetzt`]);
  files[file].unknown = { name: "Blei" };
  assert.ok(found(files).some((e) => e.includes("unknown.until")), "until ist Pflicht");
});

test("FA-E-49: ein Platz hinter einem Eintrag ohne visibleIf meldet room.character-shadowed", () => {
  const files = fixture(), open = structuredClone(files[ROOM].characters[0]);
  delete open.visibleIf;
  files[ROOM].hotspots["hotspot-kiste"].verbs.use = [{ type: "setFlag", flag: "woche2" }];
  const second = { ...open, visibleIf: { flag: "woche2" } };
  files[ROOM].characters = [second, open];
  assert.deepEqual(found(files), [], "bedingt zuerst, ohne Bedingung zuletzt: beide erreichbar");
  files[ROOM].characters = [second, open, second, open];
  const message = (i) => `room.character-shadowed ${ROOM} characters.${i}: Platz von „${open.character}“ gilt nie, weil characters.1 kein visibleIf hat. Eintrag ohne visibleIf ans Ende stellen`;
  assert.deepEqual(found(files), [message(2), message(3)]);
});

test("FA-E-46: die Sperrbedingung einer Option zählt als gelesen", () => {
  const files = fixture();
  files["content/dialogs/d.json"] = dialog({ a: node([{ id: "x", text: "X", lockedIf: { flag: "nie" }, end: true }]) });
  assert.deepEqual(found(files), ["content.flag-never-set content/dialogs/d.json nodes.a.options.0.lockedIf: Flag „nie“ wird nirgends gesetzt"]);
});

/** Fixtures mit Splittern unter diesen IDs, flach unter items/ */
function withSplitters(...items) {
  const files = fixture();
  for (const { id, ...more } of items) {
    files[`content/items/${id}/item.json`] = { schemaVersion: 1, id, name: id, description: "Glimmt.", type: "splitter", maxCount: 2, ...more };
    files[`content/items/${id}/icon.svg`] = files["content/items/kugel/icon.svg"];
  }
  return files;
}

test("FA-G-16: ein Splitter mit Höchstmenge besteht, Splitter ohne Höchstmenge wird gemeldet", () => {
  assert.deepEqual(found(withSplitters({ id: "splitter" })), []);
  assert.deepEqual(found(withSplitters({ id: "splitter", maxCount: undefined })), ["item.quest-max-missing content/items/splitter/item.json Splitter braucht maxCount"]);
});

test("FA-G-16: zweiter Splitter wird gemeldet", () => {
  assert.deepEqual(found(withSplitters({ id: "splitter" }, { id: "zweiter" })), [
    "item.splitter-duplicate content/items/zweiter/item.json Es gibt schon den Splitter „splitter“, je Spiel ist nur einer erlaubt",
  ]);
});

test("FA-G-16: Rezept mit Splitter als Ergebnis wird gemeldet", () => {
  const files = withSplitters({ id: "splitter" }), [file, recipe] = Object.entries(files).find(([name]) => name.startsWith("content/recipes/"));
  files[file] = { ...recipe, result: "splitter" };
  assert.deepEqual(found(files), [`recipe.result-quest ${file} result: Splitter „splitter“ ist nicht herstellbar`]);
});

test("FA-G-16: Splitter unter combine wird gemeldet, an ihm selbst und beim anderen Gegenstand", () => {
  const combine = (id) => ({ [id]: [say("Zisch.")] });
  const hint = "Den Splitter „splitter“ bietet das Menü nie zum Kombinieren an. Entferne den Eintrag oder nutze `useItem` oder `give` am Ziel";
  assert.deepEqual(found(withSplitters({ id: "splitter", combine: combine("kugel") })), [`item.splitter-combine content/items/splitter/item.json combine.kugel: ${hint}`]);
  const other = { id: "trank", type: "alchemie", maxCount: undefined };
  assert.deepEqual(found(withSplitters({ id: "splitter" }, { ...other, combine: combine("splitter") })), [`item.splitter-combine content/items/trank/item.json combine.splitter: ${hint}`]);
  assert.deepEqual(found(withSplitters({ id: "splitter" }, { ...other, combine: combine("kugel") })), []);
});

test("NF-V-01: Ausgang auf fehlenden Spawn und Gegenstand nur mit item.json werden richtig behandelt", () => {
  const files = fixture();
  files[ROOM].hotspots["hotspot-kiste"].exit = { room: "testraum", spawn: "hinten" };
  files[ROOM].hotspots["hotspot-kiste"].useItem = { trank: [say("Zisch.")] };
  files["content/items/trank/item.json"] = { schemaVersion: 1, id: "trank", name: "Trank", description: "Blau.", type: "alchemie" };
  files["content/items/trank/icon.svg"] = files["content/items/kugel/icon.svg"];
  assert.deepEqual(found(files), [`content.ref-missing ${ROOM} hotspots.hotspot-kiste.exit: Spawn „hinten“ gibt es in „testraum“ nicht`]);
});

test("NF-V-01: gelesenes, aber nie gesetztes Flag meldet content.flag-never-set, taken-Flags sind ausgenommen", () => {
  const files = fixture();
  files[ROOM].parts = { ...files[ROOM].parts, offen: { visibleIf: { flag: "tuer-auf" } }, weg: { visibleIf: { not: { flag: "item.testraum.kugel.taken" } } } };
  const svg = ROOM.replace("room.json", "room.svg");
  files[svg] = files[svg].replace('<g id="layer-background">', '<g id="layer-background"><g data-part="offen"/><g data-part="weg"/>');
  assert.deepEqual(found(files), [`content.flag-never-set ${ROOM} parts.offen.visibleIf: Flag „tuer-auf“ wird nirgends gesetzt`]);
});

test("NF-V-01: Dialog mit fehlendem Knoten, unerreichbarem Knoten, Schleife ohne Ende und doppelter Option", () => {
  const files = fixture();
  files["content/dialogs/d.json"] = dialog({
    a: node([{ id: "x", text: "1", next: "b" }, { id: "x", text: "2", next: "fehlt" }]),
    b: node([{ id: "y", text: "3", next: "a" }]),
    insel: node(),
  });
  assert.deepEqual(found(files).map((l) => l.split(" ").slice(0, 3).join(" ")), [
    "dialog.node-unknown content/dialogs/d.json nodes.a.options.1.next:",
    "dialog.option-duplicate content/dialogs/d.json nodes.a.options.1:",
    "dialog.no-end content/dialogs/d.json nodes.a:",
    "dialog.no-end content/dialogs/d.json nodes.b:",
    "dialog.unreachable content/dialogs/d.json nodes.insel:",
  ]);
});

/** Knoten, die `dialog.end-conditional` meldet. Im Knotengraphen gibt es immer ein Ende, nie gesetzte Flags zählen hier nicht. */
function trapped(nodes, cutscenes = {}) {
  const files = fixture();
  files["content/dialogs/d.json"] = dialog(nodes);
  for (const [id, steps] of Object.entries(cutscenes)) files[`content/cutscenes/${id}.json`] = { schemaVersion: 1, id, steps };
  const { errors } = validateContent(files);
  assert.deepEqual(errors.filter((e) => e.code === "content.schema" || e.code === "dialog.no-end"), []);
  return errors.filter((e) => e.code === "dialog.end-conditional").map((e) => e.message.split(":")[0]);
}
const F = { flag: "f" }, NOT_F = { not: F };
const bySecret = { if: { flag: "geheim" } };
const setF = { type: "setFlag", flag: "f" };
const bye = (more) => ({ id: "tschuess", text: "Tschüss", end: true, ...more });
const again = (more) => ({ id: "nochmal", text: "Noch mal", next: "a", ...more });

test("NF-V-01, FA-E-46: Ende nur unter Bedingung und freie Antwort im Kreis wird gemeldet", () => {
  assert.deepEqual(trapped({ a: node([again(), bye({ if: F })]) }), ["nodes.a"]);
  assert.deepEqual(trapped({ a: node([again(), bye({ lockedIf: F })]) }), ["nodes.a"]);
  assert.deepEqual(trapped({ a: node([again({ next: "b" })]), b: node([again(), bye({ if: F })]) }), ["nodes.b"], "Beheben lässt es sich nur am Knoten mit der bedingten Antwort");
  // Bedingter Kreis: Mit gesetztem Flag gibt es nur „Noch mal“.
  assert.deepEqual(trapped({ a: node([again({ if: F }), bye({ if: NOT_F })]) }), ["nodes.a"]);
  // Der Effekt sperrt das Ende erst im Gespräch.
  assert.deepEqual(trapped({ a: node([again({ effects: [setF] }), bye({ if: NOT_F })]) }), ["nodes.a"]);
});

test("NF-V-01, FA-E-46: bedingte Antworten mit sicherem Ausweg werden nicht gemeldet", () => {
  assert.deepEqual(trapped({ a: node([again(), bye({ if: F }), { ...bye(), id: "frei" }]) }), []);
  // Nichts wählbar: Der Dialog endet von selbst.
  assert.deepEqual(trapped({ a: node([bye({ lockedIf: F })]) }), []);
  // Genau gegenteilige Bedingungen: Eine von beiden geht immer.
  assert.deepEqual(trapped({ a: node([again(), bye({ if: F }), { ...bye({ if: NOT_F }), id: "sonst" }]) }), []);
  // Frage, die nach dem Stellen verschwindet, und Ende, das ein Effekt freigibt.
  assert.deepEqual(trapped({ a: node([again({ if: NOT_F, effects: [setF] }), bye(bySecret)]) }), []);
  assert.deepEqual(trapped({ a: { ...node([again(), bye({ if: F })]), effects: [setF] } }), []);
  // Raumwechsel schließt den Dialog, auch vor `next`.
  assert.deepEqual(trapped({ a: node([again(), again({ id: "weg", effects: [{ type: "changeRoom", room: "testraum", spawn: "start" }] }), bye({ if: F })]) }), []);
});

test("NF-V-01, FA-E-46: Zwischensequenz, if-Effekt und Gegenstände zählen für den Ausweg mit", () => {
  const show = again({ if: NOT_F, effects: [{ type: "startCutscene", cutscene: "stueck" }] });
  assert.deepEqual(trapped({ a: node([show, bye(bySecret)]) }, { stueck: [say("Ta-da."), setF] }), []);
  assert.deepEqual(trapped({ a: node([show, bye(bySecret)]) }, { stueck: [say("Ta-da.")] }), ["nodes.a"]);
  assert.deepEqual(trapped({ a: { ...node([again(), bye({ if: F })]), effects: [{ type: "if", cond: NOT_F, then: [setF] }] } }), []);
  const has = { hasItem: "kugel" };
  assert.deepEqual(trapped({ a: node([again({ effects: [{ type: "addItem", item: "kugel" }] }), bye({ if: has })]) }), []);
  assert.deepEqual(trapped({ a: node([again({ if: has, effects: [{ type: "removeItem", item: "kugel" }] }), bye(bySecret)]) }), []);
});

test("NF-V-01, FA-E-46: Spielende, gelöschtes Flag, Aufheben und Sequenzen, die sich gegenseitig starten", () => {
  assert.deepEqual(trapped({ a: node([again(), again({ id: "schluss", effects: [{ type: "endGame" }] }), bye({ if: F })]) }), []);
  assert.deepEqual(trapped({ a: node([again({ effects: [{ type: "clearFlag", flag: "f" }] }), bye({ if: F })]) }), ["nodes.a"]);
  assert.deepEqual(trapped({ a: node([again({ effects: [{ type: "clearFlag", flag: "f" }] }), bye({ if: NOT_F })]) }), []);
  assert.deepEqual(trapped({ a: node([again({ effects: [{ type: "pickUp", item: "kugel" }] }), bye({ if: { hasItem: "kugel" } })]) }), []);
  const start = (cutscene) => ({ type: "startCutscene", cutscene });
  assert.deepEqual(trapped({ a: node([again({ effects: [start("eins")] }), bye({ if: F })]) }, { eins: [start("zwei")], zwei: [start("eins"), setF] }), []);
});

test("NF-V-01, FA-E-46: abgegeben ist abgegeben, wenn es höchstens ein Stück gibt", () => {
  const d = { id: "d", start: "a", nodes: { a: { options: [{ id: "geben", next: "b", effects: [{ type: "removeItem", item: "ring" }] }] }, b: { options: [again({ next: "b" }), bye({ if: { not: { hasItem: "ring" } } })] } } };
  const stuck = (maxCount) => [...trappedNodes(d, new Set(["a", "b"]), { clocks: new Map(), cutscenes: new Map(), counters: new Map(), scales: new Map(), items: new Map([["ring", { def: { maxCount } }]]) })];
  assert.deepEqual(stuck(1), []);
  assert.deepEqual(stuck(2), [["b", "mit Gegenstand „ring“"]]);
});

test("NF-V-01, FA-E-46: die Meldung nennt einen Spielstand", () => {
  const files = fixture();
  files["content/dialogs/d.json"] = dialog({ a: node([again(), bye({ if: { all: [F, { not: { hasItem: "kugel" } }] } })]) });
  const { message } = validateContent(files).errors.find((e) => e.code === "dialog.end-conditional");
  assert.match(message, /^nodes\.a: .*(ohne Flag „f“|mit Gegenstand „kugel“)/);
});

test("NF-V-01, FA-E-46: bei sehr vielen gelesenen Flags verlangt die Prüfung einen Weg ohne Bedingung", () => {
  const many = Array.from({ length: MAX_FACTS + 1 }, (_, i) => ({ flag: `f${i}` }));
  const ends = (all) => [bye({ if: { all } }), { ...bye({ if: { not: { all } } }), id: "sonst" }];
  assert.deepEqual(trapped({ a: node([again(), ...ends(many.slice(1))]) }), []);
  assert.deepEqual(trapped({ a: node([again(), ...ends(many)]) }), ["nodes.a"]);
  assert.deepEqual(trapped({ a: node([again(), ...ends(many), { ...bye(), id: "frei" }]) }), []);
  assert.deepEqual(trapped({ a: node(ends(many)) }), [], "Jede Antwort endet, hier läuft nichts im Kreis");
});

test("NF-V-01: Dialog mit Rücksprung und Ende ist gültig, Sprecher player ist erlaubt", () => {
  const files = fixture();
  files["content/dialogs/d.json"] = dialog({
    a: node([{ id: "frage", text: "?", next: "b" }, { id: "tschuess", text: "Tschüss", end: true }]),
    b: { lines: [{ speaker: "figur-b", text: "!" }], options: [{ id: "zurueck", text: "…", next: "a" }] },
  });
  assert.deepEqual(found(files), []);
});

const ITEM = "content/items/stein/item.json";
const KUGEL = "content/items/kugel/item.json";
const stein = (fields = {}) => ({ schemaVersion: 1, id: "stein", name: "Stein", description: "Grau.", type: "quest", maxCount: 1, ...fields });
const withStein = (item) => {
  const files = fixture();
  return { ...files, [ITEM]: item, "content/items/stein/icon.svg": files["content/items/kugel/icon.svg"] };
};
const firstPart = (lines) => lines.map((l) => l.split(":")[0]);

test("FA-G-11: Beispieldatei wird akzeptiert, Definition, world.svg und icon.svg stehen im Index", () => {
  const { content, errors } = validateContent(withStein(stein({ combine: { kugel: [{ type: "removeItem", item: "kugel" }] } })));
  assert.deepEqual(errors, []);
  const kugel = content.items.get("kugel");
  assert.deepEqual(kugel?.def, { schemaVersion: 1, id: "kugel", name: "Kugel", description: "Eine rote Kugel.", type: "quest", maxCount: 1 });
  assert.match(kugel?.worldSvg ?? "", /data-part="anchor"/);
  assert.match(kugel?.iconSvg ?? "", /viewBox="0 0 128 128"/);
  assert.deepEqual(content.items.get("stein")?.def.combine, { kugel: [{ type: "removeItem", item: "kugel" }] });
});

test("FA-G-11: jede item.json mit fehlendem Pflichtfeld wird mit content.schema abgelehnt", () => {
  for (const field of ["schemaVersion", "id", "name", "description", "type"]) {
    const item = stein();
    delete item[field];
    const { content, errors } = validateContent(withStein(item));
    assert.deepEqual(firstPart(errors.map((e) => `${e.code} ${e.file} ${e.message}`)), [`content.schema ${ITEM} ${field}`], field);
    assert.equal(content.items.has("stein"), false, field);
  }
});

test("FA-G-11: unbekannter Typ und Höchstmenge unter 1 werden mit content.schema abgelehnt", () => {
  assert.deepEqual(firstPart(found(withStein(stein({ type: "werkzeug" })))), [`content.schema ${ITEM} type`]);
  assert.deepEqual(firstPart(found(withStein(stein({ maxCount: 0 })))), [`content.schema ${ITEM} maxCount`]);
});

test("FA-G-11: Questgegenstand ohne maxCount und Alchemiegegenstand mit maxCount werden gemeldet", () => {
  assert.deepEqual(found(withStein(stein({ maxCount: undefined }))), [`item.quest-max-missing ${ITEM} Questgegenstand braucht maxCount`]);
  assert.deepEqual(found(withStein(stein({ type: "alchemie" }))), [`item.alchemie-max-forbidden ${ITEM} Alchemiegegenstand darf kein maxCount haben`]);
  assert.deepEqual(found(withStein(stein({ type: "alchemie", maxCount: undefined }))), []);
});

test("FA-G-11: Gegenstand ohne icon.svg meldet item.icon-missing, mit Icon kein Fehler", () => {
  const files = withStein(stein());
  assert.deepEqual(found(files), []);
  delete files["content/items/stein/icon.svg"];
  assert.deepEqual(found(files), [`item.icon-missing ${ITEM} icon.svg fehlt neben item.json`]);
});

test("FA-G-11: dieselbe Kombination bei beiden Gegenständen meldet item.combine-duplicate einmal", () => {
  const files = withStein(stein({ combine: { kugel: [say("Klack.")] } }));
  files[KUGEL].combine = { stein: [say("Klick.")] };
  assert.deepEqual(found(files), [
    `item.combine-duplicate ${KUGEL} combine.stein: Kombination steht auch bei „stein“ (combine.kugel), sie gehört nur zu einem`,
  ]);
});

test("FA-G-11: Verweise in combine auf unbekannte Gegenstände und in den Effekten werden gemeldet", () => {
  const files = withStein(stein({ combine: { glas: [{ type: "addItem", item: "kegel" }, { type: "setFlag", flag: "stein-genutzt" }] } }));
  files[ROOM].hotspots["hotspot-kiste"].visibleIf = { flag: "stein-genutzt" };
  assert.deepEqual(found(files), [
    `content.ref-missing ${ITEM} combine.glas: Gegenstand „glas“ gibt es nicht`,
    `content.ref-missing ${ITEM} combine.glas.0: Gegenstand „kegel“ gibt es nicht`,
  ]);
});

test("FA-G-11: platzierter Gegenstand ohne world.svg meldet item.world-missing, ohne item.json ist er unbekannt", () => {
  const noWorld = fixture();
  delete noWorld["content/items/kugel/world.svg"];
  // Die Kugel liegt in beiden Testräumen (FA-E-16: nebenraum), jede Platzierung meldet für sich.
  const NEBENRAUM = "content/rooms/nebenraum/room.json";
  const inBoth = (line) => [NEBENRAUM, ROOM].map((room) => `${line[0]} ${room} ${line[1]}`);
  assert.deepEqual(found(noWorld), inBoth(["item.world-missing", "items.0: Gegenstand „kugel“ hat kein world.svg"]));
  const noJson = withoutScale(fixture());
  delete noJson[KUGEL];
  // Nur die Platzierung prüfen: Einsatzort, Kombination und Waage (FA-E-14, FA-E-15, FA-E-67) verweisen sonst auch auf die Kugel.
  delete noJson[ROOM].hotspots["hotspot-kiste"].useItem;
  delete noJson["content/items/trank/item.json"].combine;
  assert.deepEqual(found(noJson), inBoth(["content.ref-missing", "items.0: Gegenstand „kugel“ gibt es nicht"]));
});

test("NF-V-01: npm run validate meldet Fehler mit Code und Datei und endet mit Exit-Code 1", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "validate-"));
  fs.cpSync(FIXTURE, dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "cutscenes.json"), "{ kaputt");
  const run = (d) => spawnSync(process.execPath, [path.join(ROOT, "tools", "content", "validate.mjs"), d], { encoding: "utf8" });
  const bad = run(dir);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^content\.json-invalid content\/cutscenes\.json kein gültiges JSON/m);
  const good = run(FIXTURE);
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /0 Fehler/);
});

test("NF-V-01: playAnimation auf eine Animation, die animations.json der Figur nicht hat, meldet content.animation-missing", () => {
  const files = fixture();
  files[ROOM].hotspots["hotspot-kiste"].verbs.use = [
    { type: "playAnimation", animation: "talk" },
    { type: "playAnimation", animation: "jubeln" },
    { type: "playAnimation", character: "figur-b", animation: "talk" },
    { type: "if", cond: { hasItem: "kugel" }, then: [{ type: "playAnimation", character: "figur-b", animation: "tanzen" }] },
  ];
  files["content/cutscenes/test-sequenz.json"].steps.push({ type: "playAnimation", character: "figur-c", animation: "verbeugen" });
  const messages = validateContent(files).errors.filter((e) => e.code === "content.animation-missing").map((e) => `${e.file} ${e.message}`);
  assert.deepEqual(messages, [
    `${ROOM} hotspots.hotspot-kiste.verbs.use.1: Spielfigur „figur-a“ hat keine Animation „jubeln“ in animations.json`,
    `${ROOM} hotspots.hotspot-kiste.verbs.use.3.then.0: Figur „figur-b“ hat keine Animation „tanzen“ in animations.json`,
    `content/cutscenes/test-sequenz.json steps.${files["content/cutscenes/test-sequenz.json"].steps.length - 1}: Figur „figur-c“ hat keine Animation „verbeugen“ in animations.json`,
  ]);
});

test("NF-V-01: playAnimation auf eine Figur ohne animations.json meldet content.animation-missing, auf eine fehlende Figur nur content.ref-missing", () => {
  const files = fixture();
  delete files["content/characters/figur-b/animations.json"];
  files[ROOM].hotspots["hotspot-kiste"].verbs.use = [
    { type: "playAnimation", character: "figur-b", animation: "talk" },
    { type: "playAnimation", character: "geist", animation: "talk" },
  ];
  const codes = validateContent(files).errors.filter((e) => e.file === ROOM).map((e) => `${e.code} ${e.message}`);
  assert.deepEqual(codes, [
    "content.ref-missing hotspots.hotspot-kiste.verbs.use.1: Figur „geist“ gibt es nicht",
    "content.animation-missing hotspots.hotspot-kiste.verbs.use.0: Figur „figur-b“ hat keine Animation „talk“ in animations.json",
  ]);
});
