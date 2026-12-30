// Epilog im Inhalt (FA-E-79): Laden, Schema, Verweise und Flags.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "./validate.ts";

const FIXTURE = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const FILE = "content/epilogs/abend.json", ROOM = "content/rooms/testraum/room.json";
const figure = (name, ...shades) => ({ figure: name, shades: shades.length ? shades : [{ as: "filled" }] });
const epilog = (extra) => ({ schemaVersion: 1, id: "abend", pictures: { reihe: { figures: [figure("anna")] } }, steps: [{ picture: "reihe", text: "Text" }], after: [], ...extra });
const load = (def, edit = () => {}) => { const files = structuredClone(FIXTURE); files[FILE] = def; edit(files); return validateContent(files); };
const codes = (def, edit) => load(def, edit).errors.map((e) => `${e.code} ${e.file}`);

test("FA-E-79: ein gültiger Epilog wird geladen, 0 Fehler", () => {
  const { content, errors } = load(epilog());
  assert.deepEqual(errors, []);
  assert.deepEqual(content.epilogs.get("abend"), { def: epilog(), file: FILE });
});

test("FA-E-79: Grenzen des Schemas: Text 240 Zeichen, 1 bis 60 Schritte, 1 bis 12 Figuren je Bild, jede einmal", () => {
  const steps = (n, text = "Text") => Array.from({ length: n }, () => ({ picture: "reihe", text }));
  const reihe = (...figures) => ({ pictures: { reihe: { figures } } }), row = (n) => reihe(...Array.from({ length: n }, (_, i) => figure(`f${i}`)));
  for (const extra of [{ steps: steps(60, "x".repeat(240)) }, row(12)]) assert.deepEqual(codes(epilog(extra)), []);
  const bad = [{ steps: [] }, { steps: steps(61) }, { steps: steps(1, "x".repeat(241)) }, { steps: steps(1, "") }, row(0), row(13), reihe(figure("anna"), figure("anna")), { after: undefined }, { fremd: 1 }];
  for (const extra of bad) assert.deepEqual(codes(epilog(extra)), [`content.schema ${FILE}`], JSON.stringify(extra).slice(0, 80));
});

test("FA-E-79: Zustände: nur filled, outline und golden, own nur bei golden, ohne if nur der letzte", () => {
  const as = (...shades) => codes(epilog({ pictures: { reihe: { figures: [figure("anna", ...shades)] } } }), (files) => { files[ROOM].onEnter = [{ type: "setFlag", flag: "da" }]; });
  const da = { flag: "da" };
  assert.deepEqual(as({ if: da, as: "golden", own: true }, { as: "outline" }), []);
  for (const shades of [[{ as: "grau" }], [{ as: "filled", own: true }], [{ as: "filled" }, { if: da, as: "outline" }]]) assert.deepEqual(as(...shades), [`content.schema ${FILE}`]);
});

test("FA-E-79: Bedingungen und Effekte eines Epilogs zählen bei Flags und Verweisen mit", () => {
  const { errors } = load(epilog({
    pictures: { reihe: { figures: [figure("anna", { if: { flag: "nie" }, as: "filled" }, { if: { flag: "danach" }, as: "golden" })] } },
    after: [{ type: "setFlag", flag: "danach" }, { type: "startDialog", dialog: "fehlt" }],
  }));
  assert.deepEqual(errors.map(({ code, file, message }) => [code, file, message]), [
    ["content.ref-missing", FILE, "after.1: Dialog „fehlt“ gibt es nicht"],
    ["content.flag-never-set", FILE, "pictures.reihe.figures.0.shades.0.if: Flag „nie“ wird nirgends gesetzt"],
  ]);
});

test("FA-E-79: epilog.picture-missing je Schritt, dessen Bild es nicht gibt", () => {
  const { errors } = load(epilog({ steps: [{ picture: "reihe", text: "Text" }, { picture: "fehlt", text: "Text" }, { picture: "constructor", text: "Text" }] }));
  assert.deepEqual(errors.map(({ code, file, message }) => `${code} ${file} ${message.split(":")[0]}`), [`epilog.picture-missing ${FILE} steps.1`, `epilog.picture-missing ${FILE} steps.2`]);
});

test("FA-E-90: Mindestens ein Schritt hat kein if, sonst content.schema, eine leere Liste meldet nur einen Fehler", () => {
  const step = (cond) => ({ ...(cond && { if: cond }), picture: "reihe", text: "Text" }), da = { flag: "da" }, set = (files) => { files[ROOM].onEnter = [{ type: "setFlag", flag: "da" }]; };
  assert.deepEqual(codes(epilog({ steps: [step(da), step(), step({ not: da })] }), set), []);
  const { errors } = load(epilog({ steps: [step(da), step({ not: da })] }), set);
  assert.deepEqual(errors.map((e) => [e.code, e.file, e.message.includes("mindestens ein Schritt braucht kein if")]), [["content.schema", FILE, true]]);
  assert.deepEqual(codes(epilog({ steps: [] })), [`content.schema ${FILE}`]);
});

test("FA-E-90: Bedingungen der Schritte zählen bei Flags und Verweisen mit, auch ein bedingter Schritt braucht sein Bild", () => {
  const { errors } = load(epilog({ steps: [{ picture: "reihe", text: "Text" }, { if: { all: [{ flag: "nie" }, { hasItem: "fehlt" }] }, picture: "weg", text: "Text" }] }));
  assert.deepEqual(errors.map(({ code, message }) => `${code} ${message.split(":")[0]}`).sort(), ["content.flag-never-set steps.1.if", "content.ref-missing steps.1.if", "epilog.picture-missing steps.1"]);
});

test("FA-E-79: startEpilog mit einem unbekannten Epilog ist content.ref-missing", () => {
  const { errors } = load(epilog(), (files) => { files[ROOM].onEnter = [{ type: "startEpilog", epilog: "fehlt" }]; });
  assert.deepEqual(errors.map(({ code, file, message }) => [code, file, message]), [["content.ref-missing", ROOM, "onEnter.0: Epilog „fehlt“ gibt es nicht"]]);
});

/** Gespräch, das nur über den Epilog enden kann */
const circle = (files) => {
  files["content/dialogs/kreis.json"] = { schemaVersion: 1, id: "kreis", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], options: [{ id: "damals", text: "Damals?", effects: [{ type: "startEpilog", epilog: "abend" }], next: "a" }, { id: "tschuess", text: "Tschüss", if: { flag: "danach" }, end: true }] } } };
};
test("FA-E-79: Die Folgen zählen im Gespräch: Setzen sie das Flag für den Ausweg, ist es keine Falle", () => {
  assert.deepEqual(codes(epilog({ after: [{ type: "setFlag", flag: "danach" }] }), circle), []);
  const trapped = codes(epilog(), (files) => { circle(files); files[ROOM].onEnter = [{ type: "setFlag", flag: "danach" }]; });
  assert.deepEqual(trapped, ["dialog.end-conditional content/dialogs/kreis.json"]);
});

test("FA-E-79: Ein Brett in den Folgen ginge mitten im Gespräch auf, board.in-scene", () => {
  const board = { schemaVersion: 1, id: "tisch", pieces: { a: { text: "A" } }, places: [{ id: "p" }], solution: { p: { piece: "a" } }, after: "keep", solved: [], wrong: [] };
  const def = epilog({ after: [{ type: "setFlag", flag: "danach" }, { type: "openBoard", board: "tisch" }] }), add = (files) => { files["content/boards/tisch.json"] = board; };
  assert.deepEqual(codes(def, add), []);
  assert.deepEqual(codes(def, (files) => { add(files); circle(files); }), [`board.in-scene ${FILE}`]);
});

test("FA-E-79, FA-E-63: Ein Zeitspiel in den Folgen begänne mitten im Gespräch, timing.in-scene", () => {
  const game = { schemaVersion: 1, id: "ruf", kind: "call", foam: 3, deadlineMs: 4000, stayMs: 1000, againMs: 3000, easy: { after: 2, deadlineMs: 7000 }, calm: "ruhig", calls: [{ id: "halt", text: "Halt!" }, { id: "weiter", text: "Weiter!" }], rounds: [{ act: "kippt", call: "halt", seen: "Etwas kippt.", leadMs: 1000, showMs: 200, calm: "a" }], boiled: [], solved: [] };
  const def = epilog({ after: [{ type: "setFlag", flag: "danach" }, { type: "startTiming", timing: "ruf" }] });
  const add = (files) => {
    files["content/timings/ruf.json"] = game;
    files["content/dialogs/ruhig.json"] = { schemaVersion: 1, id: "ruhig", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "In Ruhe." }] } } };
  };
  assert.deepEqual(codes(def, add), []);
  assert.deepEqual(codes(def, (files) => { add(files); circle(files); }), [`timing.in-scene ${FILE}`]);
});

test("FA-E-79: Startet ein Epilog sich selbst, direkt, über eine Sequenz oder einen anderen Epilog, ist das epilog.recursive", () => {
  const me = { type: "startEpilog", epilog: "abend" }, cut = { type: "startCutscene", cutscene: "zurueck" }, da = { flag: "danach" };
  const scene = (...steps) => (files) => { files["content/cutscenes/zurueck.json"] = { schemaVersion: 1, id: "zurueck", steps }; };
  const found = (after, edit) => load(epilog({ after }), edit).errors.map((e) => `${e.code} ${e.file} ${e.message.split(":")[0]}`);
  assert.deepEqual(found([me]), [`epilog.recursive ${FILE} after.0`]);
  assert.deepEqual(found([{ type: "setFlag", flag: "danach" }, { type: "if", cond: da, then: [me] }]), [`epilog.recursive ${FILE} after.1.then.0`]);
  assert.deepEqual(found([cut], scene(me)), [`epilog.recursive ${FILE} after.0`]);
  const other = (files) => { files["content/epilogs/zweiter.json"] = { ...epilog({ after: [me] }), id: "zweiter" }; };
  assert.deepEqual(found([{ type: "startEpilog", epilog: "zweiter" }], other), [`epilog.recursive ${FILE} after.0`, "epilog.recursive content/epilogs/zweiter.json after.0"]);
  // Kein Kreis: Die Sequenz startet den Epilog, er selbst nichts. Oder er startet eine Sequenz, die sich selbst startet, das meldet der Kern.
  assert.deepEqual(found([], scene(me)), []);
  assert.deepEqual(found([cut], scene(cut)), []);
});
