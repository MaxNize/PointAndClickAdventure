import assert from "node:assert/strict";
import test from "node:test";
import type { Data3DTexture, WebGPURenderer } from "three/webgpu";
import { NOISE_SIZE, noiseTextures, prepareNoise } from "./noise.ts";
import { levelsOf, type Level } from "./noiseLevels.ts";

test("FA-E-32: Jede Stufe halbiert die Kante und mittelt je acht Punkte, für jeden Kanal getrennt", () => {
  const data = new Uint8Array(8 ** 3 * 4).map((_, i) => (i % 4 === 3 ? 200 : ((i >> 2) % 8 < 2 ? 80 : 40)));
  const levels = levelsOf(data, 8);
  assert.deepEqual(levels.map((l) => [l.width, l.height, l.depth, l.data.length]), [[8, 8, 8, 2048], [4, 4, 4, 256]]);
  assert.equal(levels[0]!.data, data);
  assert.deepEqual([...levels[1]!.data.slice(0, 8)], [80, 80, 80, 200, 40, 40, 40, 200]);
});

test("FA-E-32: Alle kleineren Stufen beider Rauschtexturen kommen auf die Grafikeinheit. three füllt sie nicht, leer wären ferne Flächen farblos", () => {
  const written: string[] = [], made = new Map<object, { texture: object }>();
  const renderer = {
    initTexture: (t: Data3DTexture) => void made.set(t, { texture: t }),
    backend: { get: (t: object) => made.get(t), device: { queue: { writeTexture: ({ texture, mipLevel }: { texture: Data3DTexture; mipLevel: number }, data: Uint8Array, layout: { bytesPerRow: number }, size: number[]) => written.push(`${texture.name} ${mipLevel} ${size.join("x")} ${layout.bytesPerRow} ${data.length}`) } } },
  } as unknown as WebGPURenderer;
  prepareNoise(renderer);
  const { detail, relief } = noiseTextures();
  assert.deepEqual(written, [detail, relief].flatMap((t) => [32, 16, 8, 4].map((n, i) => `${t.name} ${i + 1} ${n}x${n}x${n} ${n * 4} ${n ** 3 * 4}`)));
  assert.equal((detail.mipmaps as unknown as Level[])[0]!.width, NOISE_SIZE);
});

test("FA-E-32: Jede Stufe hat denselben Mittelwert wie das Original, das Muster wird in der Ferne ruhiger, nicht heller", () => {
  for (const t of Object.values(noiseTextures())) {
    const means = (t.mipmaps as unknown as Level[]).map(({ data }) => data.reduce((s, v) => s + v, 0) / data.length);
    for (const m of means) assert.ok(Math.abs(m - means[0]!) < 0.5, `${t.name}: ${means.join(", ")}`);
  }
});
