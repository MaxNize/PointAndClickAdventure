import assert from "node:assert/strict";
import test from "node:test";
import { createSwitches } from "./switched.ts";

test("FA-E-36: Ein geschalteter Klang erklingt einmal beim Angehen, aber nicht für das, was beim Betreten schon an ist", () => {
  const due = createSwitches();
  assert.deepEqual([due("a", true, 0, { fresh: true }), due("a", true, 1)], [false, false], "war schon an");
  assert.deepEqual([due("a", false, 2), due("a", true, 3), due("a", true, 4)], [false, true, false], "geht an");
  assert.deepEqual([due("a", false, 5), due("a", true, 6, { fresh: true }), due("a", true, 7)], [false, false, false], "ging beim Raumwechsel an");
  assert.equal(due("b", true, 8), false, "beim ersten Blick schon an");
});

test("FA-E-36: Mit `after` muss der Drive so lange ohne Pause an sein", () => {
  const due = createSwitches(), at = (time: number, on = true) => due("a", on, time, { after: 2 });
  assert.deepEqual([at(0, false), at(1), at(2.9), at(3), at(4)], [false, false, false, true, false]);
  assert.deepEqual([at(5, false), at(6), at(7), at(7.5, false), at(8), at(9.5), at(10)], [false, false, false, false, false, false, true]);
});
