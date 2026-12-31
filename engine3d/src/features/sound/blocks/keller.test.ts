// Klänge für die Stimmung im Kellerflügel: Pegel, Anstieg und Höhen, gerechnet bei Lautstärke 0,7.
import assert from "node:assert/strict";
import { test } from "node:test";
import { filter, peakOf, rmsOf, thud } from "../dsp.ts";
import { loudness } from "../store.ts";
import { renderBlock } from "./index.ts";
import { CELLAR_MOOD, LAST_STEP, STOPS_AT } from "./keller.ts";

const RATE = 48000, OUT = loudness({ muted: false, volume: 0.7 }), db = (x: number) => 20 * Math.log10(x + 1e-12);
const PEAK: Record<string, number> = { "keller-gang-zwei": -20, "keller-nah": -9, "feuerstein-nah": -9, "leder-ruhig": -24 };
const NAMES = Object.keys(PEAK).flatMap((name) => [`${name}-a`, `${name}-b`]), wave = (name: string) => renderBlock(name).channels[0]!;
/** Kürzeste Zeit (ms) von einem Zehntel der Spitze bis zu 90 %, über alle Einsätze */
function fastest(x: Float32Array): number {
  const top = peakOf([x]), hold = 0.02 * RATE; let quiet = 0, held = 0, seen = -hold, best = Infinity, up = false;
  for (let i = 0; i < x.length; i++) {
    const v = Math.abs(x[i]!) / top;
    if (v >= 0.1) { if (i - seen > hold) { quiet = i; up = false; } seen = i; }
    held = Math.max(v, held * 0.999);
    if (!up && held >= 0.9) { best = Math.min(best, i - quiet); up = true; }
  }
  return (best / RATE) * 1000;
}
/** Spitze über 3 kHz, steil getrennt */
const above = (x: Float32Array) => peakOf([[0, 1, 2].reduce<Float32Array>((y) => filter(y, RATE, "high", 3000), x.slice())]);
const level = (x: Float32Array, from: number, to: number) => db(rmsOf([x.subarray(Math.round(from * RATE), Math.round(to * RATE))]));

test("FA-E-73: Kellerflügel: Jeder Klang hat zwei Fassungen und genau seine Spitze", () => {
  assert.deepEqual(Object.keys(CELLAR_MOOD).sort(), [...NAMES].sort());
  for (const name of NAMES) { const peak = db(peakOf([wave(name)]) * OUT), want = PEAK[name.slice(0, -2)]!; assert.ok(Math.abs(peak - want) < 0.1, `${name}: ${peak.toFixed(1)} statt ${want} dBFS`); }
});

test("FA-E-73: Kellerflügel: Kein Klang steigt schneller an als in 25 ms, keiner ist über 3 kHz lauter als −20 dBFS", () => {
  for (const name of NAMES) {
    const x = wave(name), rise = fastest(x), high = db(above(x) * OUT);
    assert.ok(rise >= 25, `${name}: Anstieg ${rise.toFixed(1)} ms`); assert.ok(high < -20, `${name}: über 3 kHz ${high.toFixed(1)} dBFS`);
    assert.ok(Math.abs(x.reduce((a, v) => a + v, 0) / x.length) < 0.01 * peakOf([x]), `${name}: Gleichanteil`);
  }
  assert.ok(fastest(thud(RATE, 116, 70, 0.3)) < 25, "Gegenprobe: ein harter Schlag fällt auf");
});

test("FA-E-73: Kellerflügel: Pausen sind still, Enden sind kurz und ohne Knacken", () => {
  for (const name of ["keller-gang-zwei-a", "keller-gang-zwei-b"]) { const x = wave(name); assert.ok(level(x, LAST_STEP - 0.5, LAST_STEP - 0.05) < level(x, LAST_STEP, LAST_STEP + 0.1) - 45, name); }
  for (const [name, end] of [["keller-nah-a", STOPS_AT + 0.04], ["keller-nah-b", 0.8]] as const) {
    const x = wave(name); assert.ok(level(x, end - 0.14, end - 0.04) > db(peakOf([x])) - 18, `${name} klingt vorher aus`); assert.ok(level(x, end + 0.02, end + 0.12) < -80, `${name} klingt nach`);
  }
});

test("FA-E-73: Kellerflügel: Tiefe Klänge tragen auch auf kleinen Lautsprechern", () => {
  for (const name of ["keller-nah-a", "keller-nah-b", "feuerstein-nah-a"]) { const x = wave(name), small = filter(filter(x.slice(), RATE, "high", 180), RATE, "high", 180); assert.ok(db(rmsOf([x])) - db(rmsOf([small])) < 10, name); }
});
