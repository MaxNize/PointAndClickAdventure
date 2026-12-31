import assert from "node:assert/strict";
import test from "node:test";
import type { Data3DTexture, NodeBuilder } from "three/webgpu";
import { float, vec3 } from "three/tsl";
import { noiseTextures } from "./noise.ts";
import type { Level } from "./noiseLevels.ts";
import { packPairs, readNoise, sideBySide, WIDE } from "./noisePacked.ts";
import type { F, V3 } from "./surface.ts";

const levels = noiseTextures().relief.mipmaps as unknown as Level[];

/** Liest BC5 zurück, wie es die Grafikeinheit laut Direct3D-Beschreibung tut. Zwei Kanäle je Punkt. */
function unpack(blocks: Uint8Array, width: number, height: number, depth: number): Float64Array {
  const out = new Float64Array(width * height * depth * 2);
  for (let at = 0; at < blocks.length; at += 8) {
    const c = (at / 8) % 2, n = at >> 4, x = (n % (width / 4)) * 4, y = (Math.floor(n / (width / 4)) % (height / 4)) * 4, z = Math.floor(n / ((width * height) / 16)), a = blocks[at]!, b = blocks[at + 1]!;
    const bits = blocks.slice(at + 2, at + 8).reduce((sum, byte, i) => sum + BigInt(byte) * (1n << BigInt(8 * i)), 0n);
    for (let i = 0; i < 16; i++) {
      const code = Number((bits >> BigInt(3 * i)) & 7n), v = code === 0 ? a : code === 1 ? b : a > b ? ((8 - code) * a + (code - 1) * b) / 7 : [((6 - code) * a + (code - 1) * b) / 5, 0, 255][Math.max(0, code - 5)]!;
      out[((z * height + y + (i >> 2)) * width + x + (i & 3)) * 2 + c] = v;
    }
  }
  return out;
}

test("FA-E-32: Links stehen die ersten beiden Kanäle, rechts die anderen, und der Rand setzt die Kachel auf beiden Seiten fort", () => {
  for (const level of levels) {
    const n = level.width, wide = n * WIDE, packed = sideBySide(level), row = 2 * n * n + n; // irgendeine Zeile
    for (let x = 0; x < wide; x++) for (let c = 0; c < 2; c++) {
      const right = x >= wide / 2, u = (((x - (right ? wide / 2 : 0) - n / 4) % n) + n) % n;
      assert.equal(packed[((row % (n * n)) * wide + x) * 2 + c], level.data[((row % (n * n)) * n + u) * 4 + c + (right ? 2 : 0)], `Stufe ${n}, x ${x}`);
    }
  }
});

test("FA-E-32: Das gepackte Relief weicht im Mittel höchstens 2,5 % ab, nirgends mehr als eine halbe Stufe seines Blocks, und die Helligkeit bleibt", () => {
  for (const level of levels.slice(0, 3)) {
    const n = level.width, wide = n * WIDE, was = sideBySide(level), now = unpack(packPairs(was, wide, n, n), wide, n, n);
    let square = 0, sum = 0, worst = 0;
    now.forEach((v, i) => { const off = v - was[i]!; square += off * off; sum += off; worst = Math.max(worst, Math.abs(off)); });
    assert.ok(Math.sqrt(square / now.length) < 0.025 * 255, `Stufe ${n}: ${Math.sqrt(square / now.length)}`);
    assert.ok(worst <= 255 / 14 + 1e-9, `Stufe ${n}: ${worst}`);
    assert.ok(Math.abs(sum / now.length) < 0.1, `Stufe ${n}: Mittel um ${sum / now.length} verschoben`);
  }
});

test("FA-E-32: Ein einfarbiger Block und einer aus zwei Werten kommen genau zurück", () => {
  const data = new Uint8Array(32).map((_, i) => (i % 2 ? 77 : i < 16 ? 10 : 200));
  assert.deepEqual([...unpack(packPairs(data, 4, 4, 1), 4, 4, 1)], [...data]);
});

/** Was in WGSL steht, wo ein Rezept liest */
function snippet(source: Data3DTexture, features?: string[]): string {
  const node = readNoise(source, vec3(0) as V3, float(0) as F) as unknown as { generateSnippet(...args: unknown[]): string };
  const builder = { renderer: { backend: { device: features && { features: new Set(features) } } }, generateTextureLevel: (_: unknown, t: string, p: string, level: string) => `ein Griff ${t} ${p} ${level}`, getNodeProperties: () => ({}) } as unknown as NodeBuilder;
  return node.generateSnippet(builder, "tex", "ort", "stufe", null, null, null, null, null, null, null);
}

test("FA-E-32: Ohne blockkomprimierte 3D-Texturen und in WebGL2 bleibt es bei einem Griff, die Flecken liest immer einer", () => {
  assert.equal(snippet(noiseTextures().relief, []), "ein Griff tex ort stufe");
  assert.equal(snippet(noiseTextures().relief), "ein Griff tex ort stufe");
  assert.equal(snippet(noiseTextures().detail, ["texture-compression-bc-sliced-3d"]), "ein Griff tex ort stufe");
});
