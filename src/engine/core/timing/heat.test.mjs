// Regeln fürs Brauen (FA-E-66)
import assert from "node:assert/strict";
import test from "node:test";
import { bandOf, boils, judgeDrop, stepHeat, swayAt } from "./heat.ts";

const RULES = { max: 1, tauMs: 4000, flames: [0.1, 0.4, 0.9, 1.3], tighter: 0.03, easy: { wider: 0.05, pace: 0.5, sway: 0.5 }, sway: { amp: 0.4, waves: [{ ms: 6000, part: 0.7, shift: 0 }, { ms: 3700, part: 0.3, shift: 1 }] } };
const CALM = { easy: false, restless: false, mistakes: 0 }, WILD = { ...CALM, restless: true }, BAND = { from: 0.25, to: 0.5 };
/** Hitze nach `ms` mit Bildern von `frame` ms */
function after(ms, frame, flame, mood, from = 0.1, load = 0) {
  let h = { heat: from, flame, load };
  for (let at = 0; at < ms; at += frame) h = stepHeat(h, at, Math.min(frame, ms - at), RULES, mood);
  return h;
}

test("FA-E-66: Im Bereich und genau auf seiner Grenze passt es, ein Tausendstel daneben nicht", () => {
  for (const heat of [0.25, 0.3, 0.5]) assert.equal(judgeDrop(heat, BAND), "hit", String(heat));
  for (const heat of [0.249, 0.501]) assert.equal(judgeDrop(heat, BAND), "miss", String(heat));
});

test("FA-E-66: Nur die größte Flamme bringt den Sud zum Überkochen", () => {
  assert.equal(boils(after(120_000, 33, 2, CALM), RULES), false);
  assert.equal(boils(after(20_000, 33, 3, CALM), RULES), true);
});

test("FA-E-66: Nach 3 und nach 20 s ist der Sud bei 8, 33 und 50 ms je Bild gleich heiß, auch wenn die Flamme schwankt", () => {
  for (const mood of [CALM, WILD, { ...WILD, easy: true }]) {
    for (const ms of [3000, 20_000]) {
      const [a, b, c] = [8, 33, 50].map((frame) => after(ms, frame, 1, mood).heat);
      assert.ok(Math.abs(a - b) < 1e-4 && Math.abs(a - c) < 1e-4, `${a} ${b} ${c}`);
    }
  }
});

test("FA-E-66: Eine Zutat nimmt dem Sud Hitze oder heizt nach, kälter als kalt wird er nie", () => {
  assert.ok(Math.abs(after(60_000, 33, 1, CALM, 0.1, 0.2).heat - 0.2) < 1e-3);
  assert.ok(Math.abs(after(60_000, 33, 1, CALM, 0.1, -0.2).heat - 0.6) < 1e-3);
  assert.equal(after(60_000, 33, 0, CALM, 0.1, 0.5).heat, 0);
});

test("FA-E-66: Jeder Fehler verengt den Bereich, leicht ist er weiter, schmaler als 0,06 wird er nie", () => {
  const wide = (mood) => { const b = bandOf(BAND, RULES, { ...CALM, ...mood }); return b.to - b.from; };
  assert.deepEqual(bandOf(BAND, RULES, CALM), BAND);
  assert.ok(Math.abs(wide({ mistakes: 1 }) - 0.19) < 1e-9 && Math.abs(wide({ mistakes: 3 }) - 0.07) < 1e-9);
  assert.ok(Math.abs(wide({ mistakes: 9 }) - 0.06) < 1e-9);
  assert.ok(Math.abs(wide({ easy: true }) - 0.35) < 1e-9);
});

test("FA-E-66: Nur ein Feuer, das niemand hält, schwankt, leicht halb so stark und träger", () => {
  const most = (mood) => Math.max(...Array.from({ length: 400 }, (_, i) => Math.abs(swayAt(i * 100, RULES, mood))));
  assert.equal(most(CALM), 0);
  assert.ok(most(WILD) > 0.25 && Math.abs(most({ ...WILD, easy: true }) - most(WILD) / 2) < 1e-9);
  assert.ok(after(3000, 33, 1, { ...CALM, easy: true }).heat < after(3000, 33, 1, CALM).heat);
});
