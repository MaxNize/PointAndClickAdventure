// Doppelseiten des lesbaren Buchs (FA-E-78): Mit `turnPage` je Seite liegt immer die nächste Doppelseite auf, keine fehlt.
import test from "node:test";
import assert from "node:assert/strict";
import { firstOf, stepsTo } from "./spread.ts";

/** Blättert von `page` aus, solange es geht. Rückgabe: jede aufliegende erste Seite */
function walk(by, page, count, span) {
  const seen = [firstOf(page, span)];
  for (let steps; (steps = stepsTo(by, page, count, span)) > 0; ) { page += by * steps; seen.push(firstOf(page, span)); }
  return seen;
}

test("FA-E-78: auf der Doppelseite liegen je zwei Seiten auf, vor und zurück der Reihe nach", () => {
  assert.deepEqual(walk(1, 1, 5, 2), [0, 2, 4]);
  assert.deepEqual(walk(-1, 4, 5, 2), [4, 2, 0]);
  assert.deepEqual(walk(-1, 3, 4, 2), [2, 0]);
  assert.deepEqual(walk(1, 0, 4, 2), [0, 2]);
});

test("FA-E-78: im schmalen Fenster liegt jede Seite einzeln auf", () => {
  assert.deepEqual(walk(1, 0, 3, 1), [0, 1, 2]);
  assert.deepEqual(walk(-1, 2, 3, 1), [2, 1, 0]);
});

test("FA-E-78: vor der ersten und nach der letzten Doppelseite geht es nicht weiter", () => {
  for (const count of [1, 2]) for (const by of [1, -1]) for (const page of [0, count - 1]) assert.equal(stepsTo(by, page, count, 2), 0);
  assert.equal(stepsTo(1, 2, 3, 2), 0);
});

test("FA-E-78: geblättert wird auf die linke Seite, sie bleibt im schmaler gezogenen Fenster liegen", () => {
  assert.deepEqual([stepsTo(1, 0, 5, 2), stepsTo(1, 1, 5, 2), stepsTo(-1, 2, 5, 2), stepsTo(-1, 3, 5, 2)], [2, 1, 2, 3]);
});
