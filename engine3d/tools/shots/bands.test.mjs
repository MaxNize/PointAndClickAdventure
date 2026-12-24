import assert from "node:assert/strict";
import test from "node:test";
import { bands, findGradient } from "./bands.mjs";

/** Verlauf von 10 bis 14 über 256 Punkte, auf ganze Stufen gerundet, wahlweise mit ±0,5 Stufe Rauschen davor. */
const ramp = (noise) => Uint8Array.from({ length: 256 * 64 }, (_, i) => Math.round(10 + (i % 256) / 64 + (noise ? ((i * 0.618) % 1) - 0.5 : 0)));

test("FA-E-38: Rauschen verkürzt die Strecken gleicher Werte und bringt Zwischentöne zurück", () => {
  const hard = bands(ramp(false), 256, 64), soft = bands(ramp(true), 256, 64);
  assert.equal(hard.run, 64);
  assert.ok(soft.run < 40, String(soft.run));
  assert.ok(soft.tones > hard.tones * 1.5, `${soft.tones} gegen ${hard.tones}`);
});

test("FA-E-38: gesucht wird der dunkle Verlauf, nicht die schwarze oder die helle Fläche", () => {
  const width = 480, gray = Uint8Array.from({ length: width * 80 }, (_, i) => { const x = i % width; return x < 160 ? 0 : x < 320 ? 10 + ((x - 160) >> 4) : 200; });
  assert.equal(findGradient(gray, width, 80, [160, 80]).x, 160);
});
