// Atem: Takt, Versatz und Vertrag. Wie er aussieht, zeigen nur Bilder.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fragmentSchema } from "../../world/schema.ts";
import { breathTimes, EXHALE } from "./breath.ts";
import { EFFECTS } from "./registry.ts";

const problems = (emitter: object) => fragmentSchema.safeParse({ schemaVersion: 1, emitters: { atem: emitter } }).error?.issues.map((i) => i.message) ?? [];

test("FA-E-41: `breath` atmet `rate`-mal je Sekunde, dazwischen ist Pause, und jeder Mund hat seinen eigenen Takt", () => {
  const starts = (seed: number) => breathTimes(0.25, seed, 0, 40).filter((p) => p.at === 0).map((p) => p.t);
  assert.equal(starts(3).length, 10);
  const all = breathTimes(0.25, 3, 4, 40).map((p) => p.t);
  assert.ok(all.filter((t, i) => i && t - all[i - 1]! > 4 - EXHALE.seconds - 0.01).length >= 8, "ohne Pausen wäre es ein Strahl");
  const phases = [1, 2, 3, 4, 5, 6, 7].map((seed) => (starts(seed)[0]! % 4).toFixed(2));
  assert.equal(new Set(phases).size, 7);
});

test("FA-E-41: Der Atem hängt nicht von der Bildrate ab", () => {
  const whole = breathTimes(0.3, 5, 0, 12), parts = Array.from({ length: 120 }, (_, i) => breathTimes(0.3, 5, i / 10, (i + 1) / 10)).flat();
  assert.deepEqual(parts.map((p) => p.t.toFixed(6)).sort(), whole.map((p) => p.t.toFixed(6)).sort());
});

test("FA-E-41: `breath` kommt im Vertrag nur dazu, Farbe und Größe bleiben den anderen Effekten", () => {
  assert.deepEqual(problems({ effect: "breath", node: "emit:atem", rate: 0.25 }), []);
  for (const extra of [{ color: "#ffffff" }, { size: [1, 1] }, { burst: { at: 0, count: 3 } }]) assert.equal(problems({ effect: "breath", node: "emit:atem", rate: 0.25, ...extra }).length, 1);
  assert.equal(problems({ effect: "hauch", node: "emit:atem", rate: 1 }).length, 1);
  const before = ["sparks", "steam", "embers", "flame", "candle", "dust", "squeak", "water", "drip", "firework", "heat"];
  for (const effect of [...before, "breath"]) assert.ok(effect in EFFECTS, effect);
  for (const effect of before) assert.deepEqual(problems({ effect, node: "emit:x", rate: 1, ...(effect === "heat" ? { size: [1, 1] } : {}) }), []);
});
