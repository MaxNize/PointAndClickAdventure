// Rechnet nach, was im Stand aus einer geraden Kante wird: mit den Versätzen des Pakets und den Gewichten aus fsrProgram.ts, ohne Grafikeinheit.
import assert from "node:assert/strict";
import { test } from "node:test";
import { generateJitterSequence, getJitterPhaseCount } from "@pmndrs/upscaler";
import { STEEP, STEEP_RIM, STILL_FRAMES } from "./fsrProgram.ts";
import { UPSCALE } from "./quality.ts";

/** Lage der Messpunkte wie im Paket: Mitte des Bildpunkts der Innenauflösung, um den Versatz verschoben, gemessen in Bildpunkten der Ausgabe */
const samplesOf = (scale: number) => generateJitterSequence(getJitterPhaseCount(1 / scale)).map(([x, y]) => (at: readonly [number, number]) => {
  const near = (v: number, j: number) => { const center = Math.round(v * scale - 0.5 - j); return [-1, 0, 1].map((k) => (center + k + 0.5 + j) / scale - v); };
  return { dx: near(at[0], x), dy: near(at[1], y) };
});

/** So viel von einer Fläche rechts von `edge` sieht der Bildpunkt nach langem Stand, 0 bis 1. Rechnet wie das Sammelprogramm. */
function coverage(scale: number, at: readonly [number, number], edge: number, steep: number): number {
  let sum = 0, all = 0;
  const samples = samplesOf(scale);
  for (let frame = 0; frame < 10 * samples.length; frame++) {
    const { dx, dy } = samples[frame % samples.length]!(at), keep = Math.exp(frame / STILL_FRAMES), row = dy.reduce((s, d) => s + Math.exp(-steep * d * d), 0);
    for (const d of dx) { const w = Math.exp(-steep * d * d) * row * keep; all += w; if (at[0] + d > edge) sum += w; }
  }
  return sum / all;
}
/** Größter Unterschied zwischen Bildpunkten entlang einer senkrechten Kante, über viele Lagen der Kante */
function dots(scale: number, steep: number): number {
  let worst = 0;
  for (let k = 0; k < 8; k++) {
    const seen = Array.from({ length: 21 }, (_, y) => coverage(scale, [500.5, 700.5 + y], 500 + (k + 0.5) / 8, steep));
    worst = Math.max(worst, Math.max(...seen) - Math.min(...seen));
  }
  return worst;
}

test("FA-E-33: im Stand ist ein gerader Umriss in der Vorgabe des Spiels nicht gepunktet", () => {
  const rim = dots(UPSCALE.balanced, STEEP_RIM), flat = dots(UPSCALE.balanced, STEEP);
  assert.ok(rim < 0.15, `Unterschied längs des Umrisses ${rim.toFixed(3)}`);
  assert.ok(rim < flat * 0.6, `Mit dem Gewicht der Flächen wären es ${flat.toFixed(3)}, am Umriss sind es ${rim.toFixed(3)}`);
});

test("FA-E-33: nativ steht an einem geraden Umriss kein Muster, deshalb bleibt dort das scharfe Gewicht", () => {
  assert.ok(dots(UPSCALE.native, STEEP) < 1e-6);
});
