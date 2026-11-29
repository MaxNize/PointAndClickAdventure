// Tests der Ansicht aus der Laufrichtung (FA-E-11, Engine-Konzept: Ansicht).
import test from "node:test";
import assert from "node:assert/strict";
import { facingFromMotion, viewFromMotion, viewOfFacing } from "./view.ts";

// Diagonalen als ganzzahlige Vektoren: |dx| = |dy| exakt, ohne Rundungsfehler aus cos/sin.
const DIRECTIONS = [
  { name: "O", dx: 1, dy: 0, facing: "right", view: "side", flipped: false },
  { name: "SO", dx: 1, dy: 1, facing: "front", view: "front", flipped: false },
  { name: "S", dx: 0, dy: 1, facing: "front", view: "front", flipped: false },
  { name: "SW", dx: -1, dy: 1, facing: "front", view: "front", flipped: false },
  { name: "W", dx: -1, dy: 0, facing: "left", view: "side", flipped: true },
  { name: "NW", dx: -1, dy: -1, facing: "back", view: "back", flipped: false },
  { name: "N", dx: 0, dy: -1, facing: "back", view: "back", flipped: false },
  { name: "NO", dx: 1, dy: -1, facing: "back", view: "back", flipped: false },
];

test("FA-E-11: 8 Richtungen ergeben Ansicht und Spiegelung wie im Engine-Konzept, 0 Abweichungen", () => {
  const deviations = DIRECTIONS.filter(({ dx, dy, facing, view, flipped }) => {
    const r = viewFromMotion(dx, dy, "front");
    return r.facing !== facing || r.view !== view || r.flipped !== flipped;
  }).map((d) => d.name);
  assert.deepEqual(deviations, []);
});

for (const { name, dx, dy, facing, view, flipped } of DIRECTIONS) {
  test(`FA-E-11: Richtung ${name} (${dx}, ${dy}) → ${facing}, ${view}, gespiegelt ${flipped}`, () => {
    assert.deepEqual(viewFromMotion(dx, dy, "back"), { facing, view, flipped });
  });
}

test("FA-E-11: ohne Bewegung (dx = dy = 0) bleibt die bisherige Blickrichtung", () => {
  for (const previous of ["left", "right", "front", "back"]) {
    assert.equal(facingFromMotion(0, 0, previous), previous);
    assert.deepEqual(viewFromMotion(0, 0, previous), viewOfFacing(previous));
  }
});

test("FA-E-11: Seitenansicht nur, wenn die horizontale Bewegung echt größer ist", () => {
  assert.equal(facingFromMotion(2, 1, "front"), "right");
  assert.equal(facingFromMotion(-2, -1, "front"), "left");
  assert.equal(facingFromMotion(1, 2, "back"), "front");
  assert.equal(facingFromMotion(1, -2, "front"), "back");
  assert.equal(facingFromMotion(-3, 3, "left"), "front");
});

test("FA-E-11: Zuordnung Blickrichtung → Ansicht wie in der Darstellung, nur links gespiegelt", () => {
  assert.deepEqual(viewOfFacing("left"), { facing: "left", view: "side", flipped: true });
  assert.deepEqual(viewOfFacing("right"), { facing: "right", view: "side", flipped: false });
  assert.deepEqual(viewOfFacing("front"), { facing: "front", view: "front", flipped: false });
  assert.deepEqual(viewOfFacing("back"), { facing: "back", view: "back", flipped: false });
});
