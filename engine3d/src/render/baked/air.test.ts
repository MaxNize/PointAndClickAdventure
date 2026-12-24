import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Group, Vector3 } from "three/webgpu";
import { addAir, openAir } from "./air.ts";
import type { ProbeRoom } from "./probes.ts";

test("FA-E-33: Dampf bekommt das gebackene Licht seines Raums, samt dem direkten und mit dem Pegel der Schichten", () => {
  const data = new Float32Array(8 * 12).map((_, i) => [Math.PI, 0, 0, 0, 0, 0, 0, 2 * Math.PI, 0, 0, 0, 0][i % 12]!), weights = [1], group = new Group(), at = new Vector3(0.2, 0.2, 0.2);
  const room = { file: { probes: { min: [0, 0, 0], count: [2, 2, 2], spacing: 0.5 }, probeData: [data], doors: [] }, mixer: { weights: () => weights, version: 0 }, group } as unknown as ProbeRoom;
  const light = () => { const c = new Color(0, 0, 0.5); addAir(group, at, c); return c.toArray().map((v) => Math.round(v * 1e4) / 1e4); };
  assert.deepEqual(light(), [0, 0, 0.5], "ohne Lichtdatei bleibt alles, wie es ist");
  const close = openAir(room);
  assert.deepEqual(light(), [1, 2, 0.5]);
  weights[0] = 0.5;
  assert.deepEqual(light(), [0.5, 1, 0.5]);
  close();
  assert.deepEqual(light(), [0, 0, 0.5]);
});
