import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three/webgpu";
import { beyond, sampleProbes } from "./probes.ts";

test("FA-E-33: Messpunkte: Am Punkt gilt sein Wert, dazwischen das Mittel, außerhalb der Rand, je Schicht mit ihrem Gewicht", () => {
  // 2 × 2 × 2 Punkte, zwei Schichten. Rot = x + 10 y + 100 z, dazu 1000 direktes Licht, die zweite Schicht das Doppelte
  const layer = (k: number) => { const data = new Float32Array(8 * 12); for (let i = 0; i < 8; i++) { data[i * 12] = k * ((i & 1) + 10 * ((i >> 1) & 1) + 100 * (i >> 2)); data[i * 12 + 6] = 1000 * k; } return data; };
  const file = { probes: { min: [1, 0, 2], count: [2, 2, 2], spacing: 0.5 }, probeData: [layer(1), layer(2)] } as never, out = new Float32Array(6);
  const red = (x: number, y: number, z: number, weights = [1, 0], direct = false) => sampleProbes(file, weights, new Vector3(x, y, z), direct, out)[0];
  assert.deepEqual([red(1, 0, 2), red(1.5, 0, 2), red(1, 0.5, 2), red(1, 0, 2.5)], [0, 1, 10, 100]);
  assert.equal(red(1.25, 0.25, 2.25), 55.5);
  assert.equal(red(9, 9, 9), 111);
  assert.equal(red(1.5, 0, 2, [0.5, 0.25]), 1);
  assert.equal(red(1.5, 0, 2, [1, 0], true), 1001);
});

test("FA-E-33: Messpunkte: Abstand zum Grundriss ist innen negativ, gleich in beiden Umlaufrichtungen", () => {
  const ring = [[0, 0], [4, 0], [4, 3], [0, 3]] as const;
  for (const r of [ring, ring.toReversed()]) assert.deepEqual([beyond(r, 2, 1), beyond(r, 6, 1), beyond(r, 2, -0.5)], [-1, 2, 0.5]);
});
