// Brauen im Inhalt (FA-E-66, FA-E-85): je Prüfcode ein Fall, der ihn auslöst, und einer daneben, der es nicht tut. Dazu Flags und Verweise im Graphen.
import test from "node:test";
import assert from "node:assert/strict";
import { brew, ITEMS, SWAY } from "../timing/testBrewing.mjs";
import { FILES, OPEN, say, set } from "../timing/testTiming.mjs";
import { contentGraph } from "./graph.ts";
import { loadContent } from "./load.ts";
import { validateContent } from "./validate.ts";

const FILE = "content/timings/spiel.json", ROOM = "content/rooms/testraum/room.json", MOVE = { type: "changeRoom", room: "testraum", spawn: "start" };
/** Inhalt, dessen Kiste das Spiel öffnet und dann `effects` ausführt */
function filesOf(def, effects = []) {
  const files = { ...structuredClone(FILES), [FILE]: def };
  files[ROOM].hotspots["hotspot-kiste"].verbs.open.push(OPEN, ...effects);
  return files;
}
const found = (def, effects) => validateContent(filesOf(def, effects)).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
const only = (errors, pattern) => { assert.equal(errors.length, 1, errors.join("\n")); assert.match(errors[0], pattern); };
const reads = (flag) => ({ type: "if", cond: { flag }, then: [] });
const tray = (...items) => items.map((item) => ({ item }));

test("FA-E-66: Ein gültiges Brauspiel mit allen Listen und Bedingungen ergibt 0 Fehler, auch mit einer Zutat ohne Runde", () => {
  const known = { flag: "vorher" }, full = { harder: { by: 0.02, when: [known] }, sway: { ...SWAY, when: known }, solved: [MOVE] };
  const def = brew(full, [{ before: [set("vorher")] }, { leave: { hasItem: "leim" } }]);
  def.tray[2].early = [say("Später."), set("zu-frueh")];
  assert.deepEqual(found(def, [reads("zu-frueh")]), []);
  assert.deepEqual(found({ ...brew(), rounds: brew().rounds.slice(0, 3) }), []);
});

test("FA-E-66: timing.item-unknown, wenn die Zutat einer Runde in „tray“ fehlt, dort doppelt steht oder in zwei Runden vorkommt", () => {
  only(found(brew({ tray: tray("leim", "salbe") })), /^timing\.item-unknown \S+spiel\.json rounds\.3\.item: Zutat „kugel“ steht nicht in „tray“/);
  only(found(brew({ tray: tray(...ITEMS, "leim") })), /^timing\.item-unknown \S+spiel\.json tray\.3\.item: Zutat „leim“ gibt es mehrmals/);
  only(found(brew({}, [{}, {}, {}, { item: "leim" }])), /^timing\.item-unknown \S+spiel\.json rounds\.3\.item: Zutat „leim“ gehört schon zu Runde 2/);
});

test("FA-E-66: content.ref-missing für eine Zutat ohne item.json", () => {
  only(found(brew({ tray: tray(...ITEMS, "fehlt") })), /^content\.ref-missing \S+spiel\.json tray\.3\.item: Gegenstand „fehlt“ gibt es nicht/);
});

test("FA-E-66: timing.effect-inside auch in „early“ einer Zutat", () => {
  const early = (list) => brew({ tray: [{ item: "kugel", early: list }, ...tray("leim", "salbe")] });
  only(found(early([say("Hm."), MOVE])), /^timing\.effect-inside \S+spiel\.json tray\.0\.early\.1: „changeRoom“/);
  assert.deepEqual(found(early([say("Hm.")])), []);
});

test("FA-E-66: content.flag-never-set für die Bedingungen aus „harder“, „sway“ und „leave“", () => {
  const no = { flag: "nie" }, never = (where) => new RegExp(`^content\\.flag-never-set \\S+spiel\\.json ${where}: Flag „nie“`);
  only(found(brew({ harder: { by: 0.02, when: [{ hasItem: "leim" }, no] } })), never("harder\\.when\\.1"));
  only(found(brew({ sway: { ...SWAY, when: { not: no } } })), never("sway\\.when"));
  only(found(brew({}, [{}, { leave: no }])), never("rounds\\.1\\.leave"));
});

test("FA-E-66, FA-E-85: Fehler und ruhiger Kessel sind lesbar, soweit es sie gibt, und nur die Engine setzt sie", () => {
  for (const flag of ["fault.1", "fault.2", "calm"]) assert.deepEqual(found(brew(), [reads(`timing.spiel.${flag}`)]), [], flag);
  only(found(brew(), [reads("timing.spiel.fault.3")]), /^content\.flag-never-set \S+room\.json/);
  only(found(brew(), [set("timing.spiel.calm")]), /^content\.flag-reserved \S+room\.json/);
});

test("FA-E-66, FA-E-85: Der Inhaltsgraph kennt Zutaten und weiß, dass das Ende Fehler und ruhigen Kessel löscht", () => {
  const { flags, items } = contentGraph(loadContent(filesOf(brew({ restart: "round" }))).content), cleared = (name) => flags[`timing.spiel.${name}`].cleared.length;
  assert.deepEqual(["fault.1", "fault.2", "calm", "round.1", "solved"].map(cleared), [1, 1, 1, 0, 0]);
  assert.deepEqual(items.leim.read.filter((r) => r.use === "drop"), [{ file: FILE, where: "tray.1.item", use: "drop" }]);
});
