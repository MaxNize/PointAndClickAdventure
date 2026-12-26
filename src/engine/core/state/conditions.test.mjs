// Tests der Bedingungen (Asset-Vertrag: Aktionen, FA-E-47): Mindestzahl erfüllter Teilbedingungen, auch verschachtelt und
// mit Gegenständen, und der Abstieg in die Teile. Ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { evalCondition, subConditions } from "./conditions.ts";

const flags = (...names) => names.map((flag) => ({ flag }));
const world = (set, held = {}) => ({ flags: new Set(set), inventory: new Map(Object.entries(held)) });
const THREE_OF_FOUR = { atLeast: { count: 3, of: flags("a", "b", "c", "d") } };

test("FA-E-47: genau an der Schwelle wahr, eins darunter falsch", () => {
  const holds = (...set) => evalCondition(THREE_OF_FOUR, world(set));
  assert.deepEqual([holds(), holds("a", "b"), holds("a", "b", "c"), holds("b", "c", "d"), holds("a", "b", "c", "d")], [false, false, true, true, true]);
  assert.equal(holds("a", "b", "x", "y"), false, "fremde Flags zählen nicht");
});

test("FA-E-47: die Mindestzahl zählt jede Art von Teilbedingung und steht selbst in not, all und any", () => {
  const two = { atLeast: { count: 2, of: [{ hasItem: "trank" }, { not: { flag: "zu" } }, THREE_OF_FOUR] } };
  assert.equal(evalCondition(two, world(["zu"], { trank: 1 })), false);
  assert.equal(evalCondition(two, world([], { trank: 1 })), true);
  assert.equal(evalCondition(two, world(["zu", "a", "b", "c"], { trank: 2 })), true, "eine Schwelle in der Schwelle");
  const set = world(["a", "b", "c"]);
  assert.equal(evalCondition({ not: THREE_OF_FOUR }, set), false);
  assert.equal(evalCondition({ all: [THREE_OF_FOUR, { flag: "d" }] }, set), false);
  assert.equal(evalCondition({ any: [THREE_OF_FOUR, { flag: "d" }] }, set), true);
});

test("FA-E-47: subConditions nennt die Teile jeder Verschachtelung, flag und hasItem haben keine", () => {
  const parts = flags("a", "b");
  assert.deepEqual([{ all: parts }, { any: parts }, { atLeast: { count: 1, of: parts } }].map(subConditions), [parts, parts, parts]);
  assert.deepEqual(subConditions({ not: parts[0] }), [parts[0]]);
  assert.deepEqual([{ flag: "a" }, { hasItem: "trank" }].map(subConditions), [[], []]);
});
