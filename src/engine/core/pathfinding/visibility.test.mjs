// Tests der Sichtprüfung und der konkaven Ecken (FA-E-08).
import test from "node:test";
import assert from "node:assert/strict";
import { concaveCorners, isSegmentWalkable } from "./visibility.ts";

const lShape = { outer: [[0, 0], [100, 0], [100, 40], [40, 40], [40, 100], [0, 100]] };
const testraum = {
  outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]],
  holes: [[[800, 820], [1000, 820], [1000, 900], [800, 900]]],
};
const reverseAll = (area) => ({ outer: [...area.outer].reverse(), holes: (area.holes ?? []).map((h) => [...h].reverse()) });
const sorted = (points) => [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);

test("FA-E-08: Segment durch ein Loch ist nicht begehbar", () => {
  assert.equal(isSegmentWalkable(testraum, [700, 860], [1100, 860]), false);
});

test("FA-E-08: Sehne über die Kerbe der L-Form ist nicht begehbar, obwohl sie keine Kante echt kreuzt", () => {
  assert.equal(isSegmentWalkable(lShape, [100, 40], [40, 100]), false);
});

test("FA-E-08: Segment durch eine Lochecke ins Loch ist nicht begehbar", () => {
  assert.equal(isSegmentWalkable(testraum, [700, 720], [900, 920]), false);
});

test("FA-E-08: Segment diagonal über ein Loch zwischen zwei Lochecken ist nicht begehbar", () => {
  assert.equal(isSegmentWalkable(testraum, [800, 820], [1000, 900]), false);
});

test("FA-E-08: Segment entlang eines Lochrands und entlang des Außenrands ist begehbar", () => {
  assert.equal(isSegmentWalkable(testraum, [800, 820], [1000, 820]), true);
  assert.equal(isSegmentWalkable(testraum, [100, 700], [1820, 700]), true);
});

test("FA-E-08: Segment, das eine Reflexecke nur streift, ist begehbar", () => {
  assert.equal(isSegmentWalkable(lShape, [10, 70], [70, 10]), true);
});

test("FA-E-08: konkave Ecken sind Reflexecken außen und konvexe Ecken der Löcher, unabhängig von der Umlaufrichtung", () => {
  assert.deepEqual(concaveCorners(lShape), [[40, 40]]);
  assert.deepEqual(concaveCorners(reverseAll(lShape)), [[40, 40]]);
  const holeCorners = [[800, 820], [800, 900], [1000, 820], [1000, 900]];
  assert.deepEqual(sorted(concaveCorners(testraum)), holeCorners);
  assert.deepEqual(sorted(concaveCorners(reverseAll(testraum))), holeCorners);
});

test("FA-E-08: Ecken auf einer Geraden sind keine konkaven Ecken", () => {
  assert.deepEqual(concaveCorners({ outer: [[0, 0], [50, 0], [100, 0], [100, 100], [0, 100]] }), []);
});
