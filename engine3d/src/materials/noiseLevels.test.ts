import assert from "node:assert/strict";
import test from "node:test";
import type { Data3DTexture, WebGPURenderer } from "three/webgpu";
import { noiseTextures, prepareNoise } from "./noise.ts";
import { levelsOf, type Level } from "./noiseLevels.ts";

test("FA-E-32: Jede Stufe halbiert die Kante und mittelt je acht Punkte, für jeden Kanal getrennt", () => {
  const data = new Uint8Array(8 ** 3 * 4).map((_, i) => (i % 4 === 3 ? 200 : ((i >> 2) % 8 < 2 ? 80 : 40)));
  const levels = levelsOf(data, 8);
  assert.deepEqual(levels.map((l) => [l.width, l.height, l.depth, l.data.length]), [[8, 8, 8, 2048], [4, 4, 4, 256]]);
  assert.equal(levels[0]!.data, data);
  assert.deepEqual([...levels[1]!.data.slice(0, 8)], [80, 80, 80, 200, 40, 40, 40, 200]);
});

type Write = { mipLevel: number; layout: { bytesPerRow: number; rowsPerImage: number }; size: number[]; bytes: number };
type Made = { label: string; format: string; size: number[]; usage: number; mipLevelCount: number; writes: Write[] };
/** Grafikeinheit zum Nachsehen. `features`: was sie kann. */
function upload(features: string[]) {
  const made = new Map<object, { texture: object }>(), created: Made[] = [], gone: string[] = [];
  const device = {
    features: new Set(features),
    createTexture: (d: Omit<Made, "writes">) => { const t = { ...d, writes: [] as Write[], destroy() {} }; created.push(t); return t; },
    queue: { writeTexture: ({ texture, mipLevel }: { texture: Made; mipLevel: number }, data: Uint8Array, layout: Write["layout"], size: number[]) => texture.writes.push({ mipLevel, layout, size, bytes: data.length }) },
  };
  const renderer = { initTexture: (t: Data3DTexture) => void made.set(t, { texture: { destroy: () => gone.push(t.name) } }), backend: { get: (t: object) => made.get(t), device } } as unknown as WebGPURenderer;
  prepareNoise(renderer);
  return { created, gone, bound: Object.values(noiseTextures()).map((t) => made.get(t)!.texture) };
}

test("FA-E-32: Alle Stufen beider Rauschtexturen kommen auf die Grafikeinheit. three füllt die kleineren nicht, leer wären ferne Flächen farblos", () => {
  const { created, gone, bound } = upload([]);
  assert.deepEqual(created.map((t) => [t.label, t.format, t.size, t.mipLevelCount]), ["rauschen-flecken", "rauschen-relief"].map((name) => [name, "rgba8unorm", [64, 64, 64], 5]));
  for (const t of created) assert.deepEqual(t.writes, [64, 32, 16, 8, 4].map((n, mipLevel) => ({ mipLevel, layout: { bytesPerRow: n * 4, rowsPerImage: n }, size: [n, n, n], bytes: n ** 3 * 4 })));
  // Gebunden wird die eigene, nur zum Lesen. Die von three ist freigegeben.
  assert.deepEqual(bound, created);
  assert.deepEqual(created.map((t) => t.usage), [6, 6]);
  assert.deepEqual(gone, ["rauschen-flecken", "rauschen-relief"]);
});

test("FA-E-32: Kann die Grafikeinheit blockkomprimierte 3D-Texturen, liegt das Relief in einem Viertel des Speichers je Griff, die Flecken bleiben", () => {
  const [spots, relief] = upload(["texture-compression-bc", "texture-compression-bc-sliced-3d"]).created;
  assert.equal(spots!.format, "rgba8unorm");
  assert.deepEqual([relief!.format, relief!.size, relief!.mipLevelCount], ["bc5-rg-unorm", [192, 64, 64], 5]);
  assert.deepEqual(relief!.writes, [64, 32, 16, 8, 4].map((n, mipLevel) => ({ mipLevel, layout: { bytesPerRow: n * 12, rowsPerImage: n / 4 }, size: [n * 3, n, n], bytes: n ** 3 * 3 })));
  assert.equal(upload(["texture-compression-bc"]).created[1]!.format, "rgba8unorm");
});

test("FA-E-32: Jede Stufe hat denselben Mittelwert wie das Original, das Muster wird in der Ferne ruhiger, nicht heller", () => {
  for (const t of Object.values(noiseTextures())) {
    const means = (t.mipmaps as unknown as Level[]).map(({ data }) => data.reduce((s, v) => s + v, 0) / data.length);
    for (const m of means) assert.ok(Math.abs(m - means[0]!) < 0.5, `${t.name}: ${means.join(", ")}`);
  }
});
