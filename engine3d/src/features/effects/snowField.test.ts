import assert from "node:assert/strict";
import { test } from "node:test";
import { METERS_PER_UNIT } from "../../world/roomShape.ts";
import type { V3 } from "./ballistics.ts";
import { createRandom } from "./emission.ts";
import { driftAt, EDGE, fieldOf, flakeAt, flakeCount, type Field, type Seed } from "./snowField.ts";

const YARD: Field = { min: [0.2, 0, 0.7], max: [13.8, 7, 14], wind: [0.08, 0] };
const random = createRandom(7), SEEDS = Array.from({ length: 400 }, (): Seed => [random(), random(), random(), random()]);

test("FA-E-60: Jede Flocke bleibt in ihrer Fläche, und an deren Rand sieht man sie nicht mehr", () => {
  for (let t = 0; t < 60; t += 0.37) for (const seed of SEEDS) {
    const { p, cover } = flakeAt(YARD, seed, t), gap = (i: number) => Math.min(p[i]! - YARD.min[i]!, YARD.max[i]! - p[i]!);
    assert.ok([0, 1, 2].every((i) => gap(i) >= -1e-9), `${p}`);
    const edge = Math.min(gap(0) / EDGE.side, gap(2) / EDGE.side, (YARD.max[1] - p[1]) / EDGE.top, (p[1] - YARD.min[1]) / EDGE.bottom);
    assert.ok(cover >= 0 && cover <= Math.min(1, edge) + 1e-9, `Deckung ${cover} bei ${edge} vom Rand`);
  }
});

test("FA-E-60: Von Bild zu Bild springt keine sichtbare Flocke: höchstens 5 cm Weg, und wer umbricht, war und ist unsichtbar", () => {
  const dt = 1 / 30;
  for (let t = 1; t < 40; t += dt * 3) for (const seed of SEEDS) {
    const now = flakeAt(YARD, seed, t, t - dt), was = flakeAt(YARD, seed, t - dt), moved = Math.hypot(...now.moved), seen = Math.hypot(...now.p.map((v, i) => v - was.p[i]!));
    assert.ok(moved < 0.05, `${moved} m`);
    // Umbruch: der Ort springt, die Bewegung nicht
    if (Math.abs(seen - moved) > 1e-6) assert.ok(now.cover < 0.3 && was.cover < 0.3, `sichtbar beim Umbruch: ${was.cover} nach ${now.cover}`);
  }
});

test("FA-E-60: „Bewegung verringern“: Pendeln und Böe laufen aus, ohne dass eine Flocke springt, danach fällt jede gerade und gleichmäßig weiter", () => {
  const dt = 1 / 30, calmAt = (t: number) => Math.min(1, Math.max(0, (t - 5) / 2));
  for (const seed of SEEDS) {
    for (let t = 5; t < 7.2; t += dt) assert.ok(Math.hypot(...flakeAt(YARD, seed, t, t - dt, [calmAt(t), calmAt(t - dt)]).moved) < 0.05);
    const ways = [9, 13, 21].map((t) => flakeAt(YARD, seed, t, t - dt, [1, 1]));
    for (const { moved, fall } of ways) [YARD.wind[0] * dt, -fall * dt, YARD.wind[1] * dt].forEach((v, i) => assert.ok(Math.abs(moved[i]! - v) < 1e-9));
  }
});

/** Deckung einer Flocke, die gerade an diesem Ort fällt: Ihr Zufall wird so gewählt, dass sie dort ankommt. Außerhalb der Fläche fällt keine. */
function coverAt(field: Field, place: V3, own: number, t: number): number {
  if (place.some((v, i) => v < field.min[i]! || v > field.max[i]!)) return 0;
  const start = flakeAt(field, [0, 0, 0, own], t).p, seed = place.map((v, i) => { const s = (v - start[i]!) / (field.max[i]! - field.min[i]!); return s - Math.floor(s); });
  const flake = flakeAt(field, [seed[0]!, seed[1]!, seed[2]!, own], t);
  assert.ok(flake.p.every((v, i) => Math.abs(v - place[i]!) < 1e-6), `${flake.p} statt ${place}`);
  return flake.cover;
}

test("FA-E-60: Zwei Nachbarflächen, die sich um den Rand überlappen, ergeben an der Naht zusammen wieder die volle Deckung", () => {
  const parts = (over: number, axis: 0 | 1): Field[] => [[0, 2000 + over], [2000, 4000]].map(([from, to]) => {
    const corner = (v: number, w: number): [number, number] => (axis ? [w, v] : [v, w]);
    return fieldOf({ area: [corner(from!, 0), corner(to!, 3000)], top: 12, wind: [0.08, 0] });
  });
  const seam = (over: number, axis: 0 | 1) => Array.from({ length: 41 }, (_, i) => {
    const at = 9.8 + i * 0.0175 + 1e-4, place: V3 = axis ? [7, 6, at] : [at, 6, 7];
    return parts(over, axis).reduce((sum, field) => sum + coverAt(field, place, 0.37, 21), 0);
  });
  for (const axis of [0, 1] as const) {
    const sums = seam(EDGE.side / METERS_PER_UNIT, axis);
    assert.ok(sums.every((v) => Math.abs(v - 1) < 1e-5), `${sums.map((v) => v.toFixed(2))}`);
    assert.ok(Math.min(...seam(0, axis)) < 0.05, "ohne Überlappung bliebe ein Streifen ohne Schnee");
  }
});

test("FA-E-60: Der Weg des Winds ist das Integral seiner Stärke, und er weht nie rückwärts", () => {
  const wind = [0.3, -0.1] as const, dt = 0.001;
  for (let t = 0; t < 40; t += 0.5) {
    const a = driftAt(wind, t), b = driftAt(wind, t + dt), speed = (b[0] - a[0]) / dt;
    assert.ok(speed > 0.59 * wind[0] && speed < 1.41 * wind[0], `${speed} m/s bei ${t} s`);
    assert.ok(Math.abs((b[1] - a[1]) / dt - speed * (wind[1] / wind[0])) < 1e-6);
  }
});

test("FA-E-60: Die Zahl der Flocken folgt aus Dichte, Rauminhalt und Stufe, der Kasten aus Einheiten des Grundrisses", () => {
  const field = fieldOf({ area: [[40, 140], [2760, 2800]], top: 7, wind: [0.08, 0] });
  for (const [a, b] of [[field.min, YARD.min], [field.max, YARD.max]] as const) a.forEach((v, i) => assert.ok(Math.abs(v - b[i]!) < 1e-9));
  assert.deepEqual([flakeCount(YARD, 2, 1), flakeCount(YARD, 2, 0.4), flakeCount(YARD, 1e-6, 1)], [2532, 1013, 1]);
  assert.deepEqual([fieldOf({ area: [[0, 0], [1, 1]], top: 3 }).min[1], fieldOf({ area: [[0, 0], [1, 1]], top: 3, bottom: 1 }).min[1]], [0, 1]);
});
