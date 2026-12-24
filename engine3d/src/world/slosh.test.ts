// Schwappen ohne Browser: Ruhe, Stoß, Grenze, Bildrate, Sprung.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { createSlosh, type Slosh } from "./slosh.ts";

const OPTIONS = { hz: 1.9, damping: 0.16, max: 24 };
/** Neigung nach x in Grad, wenn das Gefäß `path` folgt. */
const lean = (slosh: Slosh, dt: number, x: number, y = 1) => { const n = new Vector3(0, 1, 0).applyQuaternion(slosh.update(dt, new Vector3(x, y, 0))); return (Math.atan2(n.x, n.y) * 180) / Math.PI; };
const series = (fps: number, seconds: number, path: (t: number) => number, slosh = createSlosh(OPTIONS)) => { lean(slosh, 0, path(0)); return Array.from({ length: Math.round(seconds * fps) }, (_, i) => lean(slosh, 1 / fps, path((i + 1) / fps))); };

test("FA-E-31: Schwappen: Ein ruhendes Gefäß bleibt waagerecht, auch ein gleichmäßig bewegtes", () => {
  assert.ok(series(60, 2, () => 3).every((a) => a === 0));
  assert.ok(series(60, 6, (t) => t * 1.2).slice(-60).every((a) => Math.abs(a) < 0.1));
});

test("FA-E-31: Schwappen: Beim Anhalten steigt die Flüssigkeit vorn, schwingt über und steht nach vier Sekunden", () => {
  const path = (t: number) => 1.2 * Math.min(t, 3), a = series(60, 7, path).slice(180); // hält bei 3 s
  const peak = Math.min(...a), back = Math.max(...a);
  // Die Normale kippt nach hinten, also steht vorn mehr
  assert.ok(peak < -8 && back > 4 && a.indexOf(peak) < a.indexOf(back), `${peak} ${back}`);
  assert.ok(a.slice(-30).every((v) => Math.abs(v) < 0.3), `Ende ${a.at(-1)}`);
});

test("FA-E-31: Schwappen: nie über die größte Neigung, auch bei Schütteln in der eigenen Frequenz und freiem Fall", () => {
  const shaken = series(60, 5, (t) => 0.25 * Math.sin(2 * Math.PI * 1.9 * t));
  assert.ok(Math.max(...shaken.map(Math.abs)) <= OPTIONS.max, `${Math.max(...shaken)}`);
  assert.ok(Math.max(...shaken) > 15);
  const falling = createSlosh(OPTIONS); let most = 0;
  for (let i = 0; i < 60; i++) most = Math.max(most, Math.abs(lean(falling, 1 / 60, 0.2 * Math.sin(i / 3), 9 - 4.9 * (i / 60) ** 2)));
  assert.ok(most <= OPTIONS.max && Number.isFinite(most));
});

test("FA-E-31: Schwappen: dt 0 ändert nichts, ein Sprung und `reset` stehen sofort still, ein Aussetzer bleibt endlich", () => {
  const slosh = createSlosh(OPTIONS), a = series(60, 0.5, (t) => t * t, slosh).at(-1)!;
  assert.ok(Math.abs(a) > 1);
  assert.equal(lean(slosh, 0, 0.25), a);
  assert.equal(lean(slosh, 1 / 60, 5), 0);
  series(60, 0.5, (t) => 5 + t * t, slosh);
  slosh.reset();
  assert.equal(lean(slosh, 1 / 60, 5.3), 0);
  assert.ok(Math.abs(lean(slosh, 2, 5.5)) <= OPTIONS.max);
});

test("FA-E-31: Schwappen: 30, 60 und 120 Bilder je Sekunde ergeben dasselbe, auch 144", () => {
  const path = (t: number) => 0.12 * Math.sin(5 * t) + 0.5 * Math.min(t, 1.5), runs = [30, 60, 120].map((fps) => series(fps, 3, path).filter((_, i) => (i + 1) % (fps / 30) === 0));
  for (const r of runs) r.forEach((v, i) => assert.ok(Math.abs(v - runs[2][i]) < 0.8, `Bild ${i}: ${v} gegen ${runs[2][i]}`));
  assert.ok(Math.abs(series(144, 3, path).at(-1)! - runs[2].at(-1)!) < 0.8);
});
