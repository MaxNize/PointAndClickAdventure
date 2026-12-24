// Reihenfolge und Zeiten der Bildstimmung ohne Browser.
import assert from "node:assert/strict";
import test from "node:test";
import { gradingOf, NEUTRAL } from "../../render/grade.ts";
import type { Mood } from "../../world/effects.ts";
import { createMoodMixer, FADE_SEC, type MoodInput } from "./mixer.ts";

const MOODS = new Map<string, Mood>([["neutral", {}], ["blass", { saturation: 0.5 }], ["warnung", { saturation: 0 }], ["satt", { saturation: 1.5 }]]);
const RULES = [{ mood: "warnung", when: { flag: "splitter" }, share: 0.5, ms: 1000 }];
const USUAL = { exposure: 1, bloom: 0.22, vignette: 0.35, occlusion: 0.9 };
const at = (room: string, more: Partial<MoodInput> = {}, ...flags: string[]): MoodInput => ({ room, picture: USUAL, drives: new Map(), state: { flags: new Set(flags), inventory: new Map() }, ...more });
const near = (a: number, b: number, what = "") => assert.ok(Math.abs(a - b) < 1e-9, `${what} ${a} statt ${b}`);

test("FA-E-36: Stimmung: Ohne Angaben bleibt das Bild genau neutral", () => {
  const m = createMoodMixer({ moods: MOODS, rules: RULES });
  for (const room of ["a", "b"]) for (let i = 0; i < 10; i++) assert.deepEqual(m.update(0.3, at(room)), { grading: NEUTRAL, picture: USUAL });
});

test("FA-E-36: Stimmung: Raum, dann Regeln, dann Antriebe", () => {
  const m = createMoodMixer({ moods: MOODS, rules: RULES });
  near(m.update(0, at("a", { mood: "blass" }, "splitter")).grading.saturation, 0.25, "beim Laden steht die Regel sofort");
  near(m.update(0.1, at("a", { mood: "blass", drives: new Map([["satt", 0.5]]) }, "splitter")).grading.saturation, 0.875);
  m.update(0.1, at("a", { mood: "blass" }));
  near(m.update(0.5, at("a", { mood: "blass" })).grading.saturation, 0.375, "die Regel blendet in 1 s aus");
});

test("FA-E-36: Stimmung: Am Raumwechsel blendet sie über, auch mitten in der Blende zurück und ohne Sprung", () => {
  const m = createMoodMixer({ moods: MOODS, rules: [] });
  assert.deepEqual(m.update(0, at("a", { mood: "blass" })).grading, gradingOf(MOODS.get("blass")!), "der erste Raum steht sofort");
  near(m.update(0, at("b")).grading.saturation, 0.5, "kein Sprung an der Schwelle");
  near(m.update(FADE_SEC / 2, at("b")).grading.saturation, 0.75);
  near(m.update(0, at("a", { mood: "blass" })).grading.saturation, 0.75, "kein Sprung beim Umkehren");
  m.update(FADE_SEC, at("a", { mood: "blass" }));
  m.update(0, at("b"));
  assert.equal(m.update(FADE_SEC, at("b")).grading, NEUTRAL);
});

test("FA-E-36: Stimmung: Ein unbekannter Name wird einmal gemeldet und ändert nichts", () => {
  const told: string[] = [], m = createMoodMixer({ moods: MOODS, rules: [] }, (t) => told.push(t));
  for (let i = 0; i < 3; i++) assert.deepEqual(m.update(0.1, at("a", { mood: "wrek" })).grading, NEUTRAL);
  assert.equal(told.length, 1);
  assert.match(told[0]!, /^mood\.unknown: .*neutral, blass/);
});

test("FA-E-36: Bildwerte des Raums gelten sofort im ersten Raum, blenden an der Schwelle und bleiben zwischen gleichen Räumen genau gleich", () => {
  const m = createMoodMixer({ moods: MOODS, rules: [] }), dark = { exposure: 0.5, bloom: 0.42, vignette: 0.55, occlusion: 0.5 };
  for (let i = 0; i < 20; i++) assert.deepEqual(m.update(0.07, at(i < 5 ? "a" : "b")).picture, USUAL);
  m.update(FADE_SEC, at("b"));
  assert.deepEqual(m.update(0, at("c", { picture: dark })).picture, USUAL);
  const half = m.update(FADE_SEC / 2, at("c", { picture: dark })).picture;
  near(half.exposure, 0.75);
  near(half.occlusion, 0.7);
  assert.deepEqual(m.update(FADE_SEC, at("c", { picture: dark })).picture, dark);
});
