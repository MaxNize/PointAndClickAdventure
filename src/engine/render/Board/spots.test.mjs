// Plätze an Klickzielen (FA-E-68): Keiner verdeckt einen anderen, keiner liegt außerhalb.
import test from "node:test";
import assert from "node:assert/strict";
import { spread } from "./spots.ts";

const SIZE = { width: 200, height: 80 }, AREA = { width: 1000, height: 600 };
const overlap = (a, b) => SIZE.width - Math.abs(a.x - b.x) > 1 && SIZE.height - Math.abs(a.y - b.y) > 1;

test("FA-E-68: weit genug auseinander bleibt jeder Platz genau an seinem Klickziel", () => {
  const points = [{ x: 200, y: 200 }, { x: 600, y: 210 }];
  assert.deepEqual(spread(points, SIZE, AREA), points);
});

test("FA-E-68: Klickziele dicht beieinander, am Rand und außerhalb des Bildes: alles bleibt frei und im Bild", () => {
  const laid = spread([{ x: 500, y: 300 }, { x: 510, y: 310 }, { x: 500, y: 300 }, { x: -400, y: 20 }, { x: 990, y: 900 }], SIZE, AREA);
  laid.forEach((a, i) => laid.slice(i + 1).forEach((b) => assert.equal(overlap(a, b), false, JSON.stringify([a, b]))));
  for (const { x, y } of laid) assert.ok(x >= 100 && x <= 900 && y >= 40 && y <= 560, `${x}, ${y}`);
});
