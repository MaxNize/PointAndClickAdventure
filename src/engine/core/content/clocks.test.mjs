// Sanduhren im Inhalt (FA-E-65): Laden, Verweise, Flags, Hinweise und die Prüfung „Gespräch ohne Ausweg“.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { clockWarnings } from "./clockChecks.ts";
import { contentGraph } from "./graph.ts";
import { validateContent } from "./validate.ts";

const FIXTURE = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const FILE = "content/clocks/eieruhr.json", ROOM = "content/rooms/testraum/room.json", TALK = "content/dialogs/warten.json";
const clock = (extra = {}) => ({ schemaVersion: 1, id: "eieruhr", seconds: 60, elapsed: [{ type: "setFlag", flag: "zu-spaet" }], ...extra });
const START = { type: "startClock", clock: "eieruhr" }, STOP = { type: "stopClock", clock: "eieruhr" };
const flag = (name) => ({ flag: `clock.eieruhr.${name}` }), asks = (cond) => ({ type: "if", cond, then: [] });

/** Testraum, in dem die Kiste `effects` ausführt */
function files({ def = clock(), effects = [START, STOP], nodes } = {}) {
  const all = structuredClone(FIXTURE);
  if (def) all[FILE] = def;
  if (nodes) all[TALK] = { schemaVersion: 1, id: "warten", start: "a", nodes };
  all[ROOM].hotspots["hotspot-kiste"].verbs.open.push(...effects);
  return all;
}
const found = (setup) => validateContent(files(setup)).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
const warned = (setup) => clockWarnings(validateContent(files(setup)).content).map((e) => `${e.code} ${e.file}`);

test("FA-E-65: eine gültige Sanduhr wird geladen, 0 Fehler", () => {
  const { content, errors } = validateContent(files());
  assert.deepEqual([errors, content.clocks.get("eieruhr")], [[], { def: clock(), file: FILE }]);
});

test("FA-E-65: seconds ist eine ganze Zahl von 5 bis 3600, elapsed ist nie leer", () => {
  for (const extra of [{ seconds: 4 }, { seconds: 3601 }, { seconds: 7.5 }, { seconds: undefined }, { elapsed: [] }, { elapsed: undefined }, { zeit: 1 }])
    assert.match(found({ def: clock(extra) }).join("\n"), new RegExp(`^content\\.schema ${FILE}`, "m"), JSON.stringify(extra));
  for (const seconds of [5, 3600]) assert.deepEqual(found({ def: clock({ seconds }) }), []);
});

test("FA-E-65: fehlende Uhr und fehlende Ziele in elapsed melden content.ref-missing", () => {
  assert.match(found({ def: null, effects: [START] }).join("\n"), /^content\.ref-missing \S+testraum\/room\.json hotspots\.hotspot-kiste\.verbs\.open\.\d+: Sanduhr „eieruhr“ gibt es nicht$/);
  assert.equal(found({ def: null, effects: [STOP] }).length, 1);
  assert.match(found({ def: clock({ elapsed: [{ type: "changeRoom", room: "nichts", spawn: "x" }] }) }).join("\n"), /^content\.ref-missing \S+eieruhr\.json elapsed\.0: Raum „nichts“/);
});

test("FA-E-65: Flags der Uhr setzt nur der Kern, gelesen dürfen sie werden, wenn jemand sie startet", () => {
  for (const type of ["setFlag", "clearFlag"]) assert.match(found({ effects: [START, STOP, { type, ...flag("on") }] }).join("\n"), /^content\.flag-reserved .*stopClock/);
  for (const name of ["on", "runs", "1", "10"]) assert.deepEqual(found({ effects: [START, STOP, asks(flag(name))] }), []);
  assert.match(found({ effects: [START, STOP, asks(flag("11"))] }).join("\n"), /^content\.flag-never-set .*„clock\.eieruhr\.11“/);
  assert.match(found({ effects: [STOP, asks(flag("on"))] }).join("\n"), /^content\.flag-never-set .*„clock\.eieruhr\.on“/);
});

test("FA-E-65: eine Uhr, die niemand anhält, meldet die Warnung clock.never-stopped, aber keinen Fehler", () => {
  assert.deepEqual([warned({ effects: [START] }), found({ effects: [START] })], [[`clock.never-stopped ${FILE}`], []]);
  assert.deepEqual([warned(), warned({ effects: [] }), warned({ effects: [START], def: clock({ elapsed: [STOP] }) })], [[], [], []]);
});

test("FA-E-65: der Inhaltsgraph nennt Start, Halt und elapsed als Fundstellen", () => {
  const { flags } = contentGraph(validateContent(files()).content), at = (list) => list.map((s) => `${s.where} ${s.via}`);
  assert.match(at(flags["clock.eieruhr.on"].set).join(), /^hotspots\.hotspot-kiste\.verbs\.open\.\d+ clock$/);
  assert.deepEqual([flags["clock.eieruhr.on"].cleared.length, flags["clock.eieruhr.3"].set.length, flags["clock.eieruhr.3"].cleared.length], [1, 1, 1]);
  assert.deepEqual(flags["zu-spaet"].set, [{ file: FILE, where: "elapsed.0" }]);
});

test("FA-E-65: Gespräch ohne Ausweg kennt Start und Halt und nur Stände, die es geben kann", () => {
  const talk = (effects, ...options) => found({ nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], effects, options: [{ id: "weiter", text: "Weiter", next: "a" }, ...options] } } }).filter((e) => !e.startsWith("content.flag-never-set"));
  const end = (cond) => ({ id: "ende", text: "Ende", if: cond, end: true }), not = (name) => ({ not: flag(name) });
  assert.deepEqual(talk([START], end(flag("on"))), []);
  assert.deepEqual(talk([STOP], end(not("on"))), []);
  assert.equal(talk([STOP], end(flag("on"))).length, 1);
  assert.equal(talk([START], end(not("on"))).length, 1);
  assert.equal(talk([], end(flag("on"))).length, 1);
  assert.deepEqual(talk([STOP, START], end(not("3"))), [], "ein neuer Start löscht die Zehntel");
  assert.deepEqual(talk([], end({ any: [not("5"), flag("3")] })), [], "das fünfte Zehntel gilt nie ohne das dritte");
  assert.deepEqual(talk([], end({ any: [not("10"), not("on")] })), [], "abgelaufen und noch an gibt es nicht");
});
