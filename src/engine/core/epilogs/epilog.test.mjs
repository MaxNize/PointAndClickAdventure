// Epilog zur Laufzeit (FA-E-79): Bilder und Texte der Reihe nach, Zustände der Schatten, Weiterschalten, Überspringen, Folgen danach,
// auch mitten in einem Gespräch und einer Zwischensequenz, dazu Speichern, Laden und neuer Inhalt.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";
import { createRuntime } from "../runtime/runtime.ts";
import { memorySaveStore } from "../save/saveStore.ts";
import { DEFAULTS, settle } from "../walkthrough/settle.ts";
import { readEpilog } from "./epilog.ts";

const FILES = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const NAMES = ["anna", "bert", "cleo", "dora"], came = (name) => ({ flag: `${name}.da` });
const GO = { type: "startEpilog", epilog: "eins" }, AFTER = { type: "setFlag", flag: "danach" }, ON = { type: "skip", line: true }, SKIP = { type: "skip" };
const picture = (shades) => ({ figures: NAMES.map((figure) => ({ figure, shades: shades(figure) })) });
/** Drei Bilder mit vier Figuren. `eins`: wer da war, ist gefüllt, sonst Umriss. `zwei`: alle golden, wer da war, zeigt seine Farbe. */
const SHADES = {
  eins: (name) => [{ if: came(name), as: "filled" }, { as: "outline" }],
  zwei: (name) => [{ if: came(name), as: "golden", own: true }, { as: "golden" }],
};
const epilog = (id, after = [{ type: "endGame" }]) => ({
  schemaVersion: 1, id, pictures: { a: picture(SHADES[id]), b: picture(SHADES[id]), c: picture(SHADES[id]) },
  steps: [{ picture: "b", text: "Erster Satz" }, { picture: "a", text: "Zweiter Satz" }, { picture: "c", text: "Dritter Satz" }], after,
});

/** Laufzeit im Testraum, Anna und Cleo waren da. `log`: Bilder in der Reihenfolge, in der sie erscheinen */
function start({ after, edit = () => {}, store = memorySaveStore(), broken = false } = {}) {
  const files = structuredClone(FILES);
  for (const id of ["eins", "zwei"]) files[`content/epilogs/${id}.json`] = epilog(id, after);
  files["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs.use = NAMES.map((name) => ({ type: "setFlag", flag: `${name}.da` }));
  edit(files);
  const { content, errors } = validateContent(files);
  if (!broken) assert.deepEqual(errors, []);
  const rt = createRuntime(content, { room: "testraum", spawn: "start" }, [], store), log = [];
  const view = () => readEpilog(rt.content, rt.state), shades = () => view()?.figures?.map(({ as, own }) => (own ? `${as}+` : as));
  rt.events.on("epilogStep", () => log.push(`${view().picture}: ${view().text}`));
  for (const type of ["epilogEnded", "dialogClosed", "gameEnded", "error"]) rt.events.on(type, (e) => log.push(e.code ?? type));
  rt.runEffects([{ type: "setFlag", flag: "anna.da" }, { type: "setFlag", flag: "cleo.da" }]);
  const send = (command) => { const r = rt.dispatch(command); return r.ok || r.error.code; };
  return { rt, log, view, shades, send, store, has: (flag) => rt.state.flags.has(flag) };
}

test("FA-E-79: 3 Bilder und Texte erscheinen in der hinterlegten Reihenfolge, nach dem letzten endet das Spiel", () => {
  const { rt, log, send } = start();
  rt.runEffects([GO, AFTER]);
  assert.deepEqual([send(ON), send(ON), rt.state.ended], [true, true, false]);
  assert.deepEqual(log, ["b: Erster Satz", "a: Zweiter Satz", "c: Dritter Satz"]);
  send(ON);
  assert.deepEqual([rt.state.ended, rt.state.epilog, log.slice(3)], [true, undefined, ["epilogEnded", "gameEnded"]]);
});

test("FA-E-79: im ersten Ende sind 2 von 4 Schatten gefüllt und 2 leere Umrisse", () => {
  const { rt, shades } = start();
  rt.runEffects([GO]);
  assert.deepEqual(shades(), ["filled", "outline", "filled", "outline"]);
});

test("FA-E-79: im zweiten Ende sind alle 4 golden, 2 davon zeigen kurz ihre eigene Farbe", () => {
  const { rt, shades } = start();
  rt.runEffects([{ type: "startEpilog", epilog: "zwei" }]);
  assert.deepEqual(shades(), ["golden+", "golden", "golden+", "golden"]);
});

test("FA-E-79: Gilt für eine Figur kein Eintrag, fehlt sie im Bild", () => {
  const { rt, view } = start({ edit: (files) => { files["content/epilogs/eins.json"].pictures.b = picture((name) => [{ if: came(name), as: "filled" }]); } });
  rt.runEffects([GO]);
  assert.deepEqual(view().figures.map((f) => f.figure), ["anna", "cleo"]);
});

test("FA-E-79: Das Bild steht, bis jemand weiterschaltet, Zeit und andere Befehle ändern nichts", () => {
  const { rt, view, send } = start();
  rt.runEffects([GO]);
  rt.tick(3_600_000);
  assert.deepEqual([view().step, send({ type: "walkTo", point: [900, 900] }), rt.busy], [0, "command.busy", true]);
});

test("FA-E-79: skip überspringt alle übrigen Bilder, die Folgen laufen trotzdem genau einmal und vor dem Rest der Liste", () => {
  const { rt, log, send, has } = start({ after: [{ type: "addItem", item: "heft" }, { type: "wait", ms: 100 }] });
  rt.runEffects([GO, AFTER]);
  send(SKIP);
  assert.deepEqual([log, rt.state.epilog, rt.state.inventory.get("heft"), has("danach")], [["b: Erster Satz", "epilogEnded"], undefined, 1, false]);
  rt.tick(100);
  assert.deepEqual([has("danach"), rt.busy], [true, false]);
});

const TALK = "content/dialogs/rueckblick.json";
const talk = (options) => ({ schemaVersion: 1, id: "rueckblick", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], options }, b: { lines: [{ speaker: "player", text: "Hm." }], effects: [AFTER], options: [{ id: "ende", text: "Ende", end: true }] } } });

for (const [how, commands] of [["bis zum Ende", [ON, ON, ON]], ["übersprungen", [SKIP]]]) test(`FA-E-79: mitten in einem Gespräch, ${how}: Danach geht das Gespräch weiter`, () => {
  const { rt, send, has } = start({ after: [], edit: (files) => { files[TALK] = talk([{ id: "damals", text: "Damals?", effects: [GO], next: "b" }]); } });
  rt.runEffects([{ type: "startDialog", dialog: "rueckblick" }]);
  rt.tick(20_000);
  send({ type: "choose", option: "damals" });
  assert.deepEqual([rt.state.epilog?.step, rt.state.dialog.options, has("danach")], [0, [], false]);
  for (const command of commands) assert.equal(send(command), true);
  rt.tick(20_000);
  assert.deepEqual([rt.state.epilog, rt.state.dialog.node, rt.state.dialog.options.map((o) => o.id), has("danach")], [undefined, "b", ["ende"], true]);
});

test("FA-E-79: in einer Zwischensequenz geht skip mit line ein Bild weiter, ohne line endet sie samt Epilog", () => {
  const edit = (files) => { files["content/cutscenes/schluss.json"] = { schemaVersion: 1, id: "schluss", steps: [GO, AFTER] }; };
  const { rt, view, send, has } = start({ after: [], edit });
  rt.runEffects([{ type: "startCutscene", cutscene: "schluss" }]);
  send(ON);
  assert.deepEqual([view().step, rt.state.cutscenes], [1, ["schluss"]]);
  send(SKIP);
  assert.deepEqual([view(), rt.state.cutscenes, has("danach"), rt.busy], [undefined, [], true, false]);
});

test("FA-E-79: Mitten in der Folge lehnt Speichern und Laden ab, der Stand davor bleibt und beginnt sie von vorn", () => {
  const first = start({ after: [AFTER] });
  assert.equal(first.send({ type: "save" }), true);
  const saved = first.store.read();
  first.rt.runEffects([GO]);
  first.send(ON);
  assert.deepEqual([first.send({ type: "save" }), first.send({ type: "load" }), first.store.read() === saved], ["save.busy", "load.busy", true]);
  const again = start({ after: [AFTER], store: first.store });
  assert.equal(again.send({ type: "load" }), true);
  assert.deepEqual([again.view(), again.has("danach")], [undefined, false]);
  again.rt.runEffects([GO]);
  assert.deepEqual([again.view().step, again.shades()], [0, ["filled", "outline", "filled", "outline"]]);
  again.send(SKIP);
  assert.deepEqual([again.has("danach"), again.send({ type: "save" })], [true, true]);
});

test("FA-E-79: Fehlt ein Bild, läuft der Text weiter", () => {
  const { rt, log, view, send } = start({ broken: true, edit: (files) => { files["content/epilogs/eins.json"].steps[1].picture = "fehlt"; } });
  rt.runEffects([GO]);
  send(ON);
  assert.deepEqual([view().text, view().figures], ["Zweiter Satz", undefined]);
  send(ON);
  assert.deepEqual([view().text, view().figures.length, log.includes("error")], ["Dritter Satz", 4, false]);
});

test("FA-E-79: Eine unbekannte Folge meldet effect.epilog-missing, die Liste läuft weiter", () => {
  const { rt, log, has } = start();
  rt.runEffects([{ type: "startEpilog", epilog: "fehlt" }, AFTER]);
  assert.deepEqual([log, has("danach")], [["effect.epilog-missing"], true]);
});

test("FA-E-79: Neuer Inhalt mit weniger Bildern zeigt das letzte, ohne die Folge endet sie", () => {
  const { rt, view, send } = start({ after: [] }), files = structuredClone(FILES);
  rt.runEffects([GO]);
  send(ON);
  files["content/epilogs/eins.json"] = { ...epilog("eins", []), steps: [{ picture: "c", text: "Nur noch einer" }] };
  rt.replaceContent(validateContent(files).content);
  assert.equal(view().text, "Nur noch einer");
  rt.replaceContent(validateContent(FILES).content);
  rt.tick(16);
  assert.deepEqual([rt.state.epilog, rt.busy], [undefined, false]);
});

test("FA-E-79: Eine Sanduhr steht, solange die Folge läuft", () => {
  const edit = (files) => { files["content/clocks/kurz.json"] = { schemaVersion: 1, id: "kurz", seconds: 10, elapsed: [AFTER] }; };
  const { rt, send, has } = start({ after: [], edit });
  rt.runEffects([{ type: "startClock", clock: "kurz" }, GO]);
  rt.tick(60_000);
  send(SKIP);
  rt.tick(9_000);
  assert.equal(has("danach"), false);
  rt.tick(2_000);
  assert.equal(has("danach"), true);
});

test("FA-E-79: Der Lösungsweg hält nicht an, seine Folgen gelten", () => {
  const { rt, has } = start({ after: [AFTER] });
  rt.runEffects([GO]);
  assert.deepEqual([settle(rt, DEFAULTS), rt.state.epilog, has("danach")], [true, undefined, true]);
});
