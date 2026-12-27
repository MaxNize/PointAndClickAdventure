import assert from "node:assert/strict";
import test from "node:test";
import { createKit } from "./index.ts";
import { stained } from "./stained.ts";

test("FA-E-33: Buntes Glas: Das Bild der Scheibe beginnt unten links, trägt sRGB und ist rundherum und ohne Glas weiß", () => {
  const { kit } = createKit("probe"), half = (x: number, y: number) => (y > 1.8 ? undefined : x < 2 ? ([0.5, 0, 0] as const) : ([0, 0, 1] as const));
  const marker = stained(kit, "glas", half, { at: [1, 1, 0], size: [2, 1], width: 20 }), { width, height, rgb } = marker.userData.glass as { width: number; height: number; rgb: string };
  assert.deepEqual([width, height, marker.position.toArray()], [20, 10, [1, 1, 0]]);
  const bytes = Buffer.from(rgb, "base64"), at = (i: number, j: number) => [...bytes.subarray((j * width + i) * 3, (j * width + i) * 3 + 3)];
  assert.deepEqual(at(3, 2), [188, 0, 0], "links unten, 0,5 linear ist 188 in sRGB");
  assert.deepEqual(at(15, 2), [0, 0, 255]);
  assert.deepEqual(at(5, 8), [255, 255, 255], "über der Scheibe");
  for (let i = 0; i < width; i++) assert.deepEqual([...at(i, 0), ...at(i, height - 1)], Array(6).fill(255), `Rand bei ${i}`);
});
