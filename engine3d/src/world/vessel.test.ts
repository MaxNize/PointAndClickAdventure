import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, CylinderGeometry } from "three";
import { vesselRadius, widening } from "./vessel.ts";

test("FA-E-33: Die Weite eines Gefäßes folgt seiner Form, bei kantigen zählt die nächste Wand", () => {
  const cone = vesselRadius(new CylinderGeometry(0.02, 0.1, 0.2, 64), [0, 0]), box = vesselRadius(new BoxGeometry(0.1, 0.2, 0.06).translate(0.3, 0, 0), [0.3, 0]);
  assert.ok(Math.abs(cone(0) - 0.06) < 0.0015, `${cone(0)}`);
  assert.ok(cone(0.08) < cone(-0.08));
  assert.ok(Math.abs(box(0.05) - 0.03) < 1e-6, `${box(0.05)}`);
});

test("FA-E-33: Wo ein Gefäß nach oben enger wird, reicht die geneigte Oberfläche auf der hohen Seite weniger weit", () => {
  const cone = vesselRadius(new CylinderGeometry(0.02, 0.1, 0.2, 64), [0, 0]);
  assert.ok(Math.abs(widening(cone, 0) + 0.4) < 0.1, `${widening(cone, 0)}`);
  assert.equal(widening(vesselRadius(new BoxGeometry(0.1, 0.2, 0.06), [0, 0]), 0), 0);
});
