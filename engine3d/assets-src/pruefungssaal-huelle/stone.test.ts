import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry } from "three";
import { facing } from "./stone.ts";

test("FA-E-34: Was in der Wand steckt, fällt samt seinen Ecken weg und kostet keinen Lichtwert", () => {
  const box = new BoxGeometry(1, 1, 1), kept = facing(box, [0, 0, 1], -0.5), at = kept.getAttribute("position"), n = kept.getAttribute("normal"), index = kept.getIndex()!;
  assert.deepEqual([at.count, n.count, index.count], [20, 20, 30], "fünf von sechs Seiten");
  assert.equal(Math.max(...index.array), at.count - 1);
  for (let i = 0; i < at.count; i++) {
    assert.ok(n.getZ(i) >= 0, "die Rückseite ist weg");
    assert.ok(Math.abs(at.getX(i) * n.getX(i) + at.getY(i) * n.getY(i) + at.getZ(i) * n.getZ(i) - 0.5) < 1e-6, "Ort und Richtung gehören noch zusammen");
  }
});
