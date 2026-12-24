import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { contrasts, finestPoint, FOOTPRINTS, pointAt } from "./pattern.ts";
import { rate } from "./rate.ts";
import { look, SCREEN, type Row, type Tri } from "./rooms.ts";

const SIZE = 512;
/** Rauschen mit einem Zufallswert je `grain` Bildpunkte, dazwischen geradlinig gemischt wie von der Grafikeinheit. */
function noise(grain: number, strength = 0.2, seam = false): Float32Array {
  let seed = 1;
  const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), n = Math.ceil(SIZE / grain) + 2, grid = Array.from({ length: n * n }, next), out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = x / grain, v = y / grain, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, g = (a: number, b: number) => grid[b * n + a]!;
    out[y * SIZE + x] = (seam && (x % 64 < 2 || y % 64 < 2) ? 0.1 : 0.5) + strength * ((g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t);
  }
  return out;
}
const pointOf = (values: Float32Array) => finestPoint(contrasts(values, SIZE, "x"));

test("FA-E-38: Mustergröße: feines Korn, weiches Rauschen, scharfe Fugen auf wolkiger Platte, glatte Fläche", () => {
  assert.ok(pointOf(noise(1)) <= 1.2);
  for (const grain of [2, 3, 4, 6, 12, 24]) { const p = pointOf(noise(grain)); assert.ok(p > grain * 0.7 && p < grain * 1.3, `${grain} Bildpunkte je Rauschpunkt, gemessen ${p}`); }
  assert.ok(pointOf(noise(16, 0.2, true)) > 8, "Fugen machen die Platte nicht fein");
  assert.equal(pointOf(new Float32Array(SIZE * SIZE).fill(0.4)), 0);
});

test("FA-E-38: Mustergröße zwischen den gemessenen Entfernungen, ganz nah wächst der Punkt mit", () => {
  const points = FOOTPRINTS.map((_, i) => 8 - i);
  assert.equal(pointAt(points, 0.25), 16);
  assert.equal(pointAt(points, 1), 7);
  assert.ok(pointAt(points, 1.5) < 7 && pointAt(points, 1.5) > 6);
  assert.equal(pointAt(points, 50), 1);
});

test("FA-E-38: Größe im Bild: Wand in 10 m Abstand, Rückseite und Fläche hinter der Kamera zählen nicht", () => {
  const camera = new PerspectiveCamera(34, SCREEN.width / SCREEN.height, 0.1, 100), wall = (z: number, turned = false): Tri => { const [a, b, c] = [new Vector3(-1, -1, z), new Vector3(1, -1, z), new Vector3(0, 1, z)]; return turned ? { a: b, b: a, c } : { a, b, c }; };
  const front = look([wall(-10)], camera), density = SCREEN.height / 2 / Math.tan((17 * Math.PI) / 180) / 10;
  assert.ok(Math.abs(front.density - density) < 1e-6);
  assert.ok(Math.abs(front.share - (2 * density ** 2) / (SCREEN.width * SCREEN.height)) < 1e-3);
  assert.equal(look([wall(-10, true), wall(10)], camera).share, 0);
});

test("FA-E-38: Urteil: grobe Wand, freigegebenes Blech, Kleinteil, Bildtextur nach Texeln je Meter", () => {
  const row = (material: string, share = 0.1, extra: Partial<Row> = {}): Row => ({ room: "r", asset: "a", material, area: 9, standard: { density: 200, share }, near: { density: 900, share: 0.1, camera: "nah" }, ...extra });
  const coarse = FOOTPRINTS.map(() => 4), { rated, unknown } = rate([row("putz"), row("stein"), row("nietenstahl-wand"), row("putz", 0.001), row("tapete", 0.1, { texel: 0.01 }), row("tapete", 0.1, { texel: 0.004 }), row("neu")], { putz: coarse, stein: FOOTPRINTS.map(() => 1), "nietenstahl-wand": coarse });
  assert.deepEqual(rated.map((r) => `${r.material} ${r.verdict}`).sort(), ["nietenstahl-wand hinweis", "putz grob", "putz klein", "stein fein", "tapete fein", "tapete grob"]);
  assert.deepEqual(unknown, ["neu"]);
});
