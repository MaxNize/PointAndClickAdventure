// Mischen der Bildstimmungen: genau an den Enden, der Reihe nach, ohne Sprung.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { composeEffects } from "../world/effects.ts";
import { createGrade, gradingOf, isPlain, mixMoods, NEUTRAL } from "./grade.ts";

const cold = gradingOf({ tint: "#88aaff", saturation: 0.5, contrast: 0.9 }), warm = gradingOf({ tint: "#ffcc99", exposure: 1.3, sway: { roll: 1, drift: 0.5, zoom: 0.01, sec: 5 } }), green = gradingOf({ saturation: 0, keep: { color: "#00ff44", width: 40 } });

test("FA-E-33: Stimmung: Ohne Ebenen kommt genau NEUTRAL heraus, Anteil 0 und 1 gelten ohne Rundung", () => {
  assert.deepEqual(mixMoods([]), NEUTRAL);
  assert.deepEqual(gradingOf({}), NEUTRAL);
  assert.deepEqual(gradingOf({ tint: "#ffffff" }), NEUTRAL);
  for (const m of [cold, warm, green]) {
    assert.deepEqual(mixMoods([{ mood: m, share: 0 }]), NEUTRAL);
    assert.deepEqual(mixMoods([{ mood: m, share: 1 }]), m);
    assert.deepEqual(mixMoods([{ mood: m, share: 1 }, { mood: NEUTRAL, share: 1 }]), NEUTRAL);
  }
  assert.ok(isPlain(NEUTRAL) && !isPlain(cold) && !isPlain(green));
  assert.ok(isPlain(gradingOf({ sway: warm.sway })), "Schwanken allein lässt die Farben in Ruhe");
});

test("FA-E-33: Stimmung: Ebenen gelten der Reihe nach und mischen sich, statt sich zu addieren", () => {
  const half = mixMoods([{ mood: cold, share: 1 }, { mood: warm, share: 0.5 }]);
  assert.ok(Math.abs(half.saturation - 0.75) < 1e-12);
  assert.ok(Math.abs(half.exposure - 1.15) < 1e-12);
  assert.equal(half.sway.sec, 5, "Wer schwankt, gibt den Umlauf vor");
  assert.ok(Math.abs(half.sway.roll - 0.5) < 1e-12);
  assert.deepEqual(mixMoods([{ mood: warm, share: 1 }, { mood: cold, share: 1 }]), cold, "die letzte volle Ebene gewinnt");
});

test("FA-E-33: Stimmung: Der ausgenommene Farbton steht vom ersten Augenblick an fest und wächst nur in seiner Stärke", () => {
  const start = mixMoods([{ mood: warm, share: 1 }, { mood: green, share: 0.01 }]);
  assert.deepEqual([start.keep, start.keepWidth], [green.keep, 40]);
  assert.ok(Math.abs(start.keepShare - 0.01) < 1e-12);
});

test("FA-E-33: Stimmung: Farbtöne ändern die Helligkeit nicht", () => {
  for (const c of [cold.tint, warm.tint, gradingOf({ shadows: "#2040ff" }).shadows]) assert.ok(Math.abs(c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722 - 1) < 1e-9);
});

test("FA-E-33: Stimmung: Jede eingetragene Stimmung lässt sich setzen, alle Werte sind endlich", () => {
  const { effects, issues } = composeEffects({ "world3d/effekte/stimmungen.json": JSON.parse(fs.readFileSync("world3d/effekte/stimmungen.json", "utf8")) }), grade = createGrade();
  assert.deepEqual(issues, []);
  for (const [name, m] of effects.moods) {
    grade.set(gradingOf(m));
    assert.ok(JSON.stringify(gradingOf(m)).includes("null") === false, name);
  }
});
