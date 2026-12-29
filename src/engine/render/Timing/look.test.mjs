// Schlichte Ansicht der Zeitspiele (FA-E-63, FA-E-64), ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { ringOf, wordsOf } from "./look.ts";
import { beat, call, start } from "../../core/timing/testTiming.mjs";

const beats = (...at) => ({ pass: 0, beats: at.map((ms) => ({ at: ms, counts: true })) });

test("FA-E-63: Der Ring ist genau auf dem Schlag voll, bleibt kurz voll und beginnt vor dem nächsten von vorn", () => {
  const full = (at, ...list) => Math.round(ringOf({ at, beat: beats(...list) }) * 100);
  assert.deepEqual([0, 1000, 1500, 1999, 2000, 2119, 2120].map((at) => full(at, 2000, 5000)), [0, 0, 50, 100, 100, 100, 0]);
  assert.deepEqual([1000, 1120, 1210, 1300].map((at) => full(at, 1000, 1300)), [100, 0, 50, 100], "enge Schläge füllen ihn schneller");
  assert.deepEqual([full(5000, 1000), full(0)], [0, 0], "nach dem letzten Schlag und ohne Schläge leer");
});

test("FA-E-63: Der Satz unterscheidet Zuhören und Mitmachen und schweigt in den Listen", () => {
  const g = start(beat({}, [{ before: [{ type: "say", text: "Hör zu." }] }, {}])), words = () => wordsOf(g.rt.content.timings.get("spiel").def, g.open());
  assert.deepEqual([g.open().phase, words()], ["before", ""]);
  g.rt.dispatch({ type: "skip" });
  assert.match(words(), /zuhören/);
  g.until(2500);
  assert.match(words(), /mitmachen/);
});

test("FA-E-64: Was falsch läuft, steht da, solange es zu sehen ist, ohne `seen` ein allgemeiner Satz", () => {
  const g = start(call({}, [{ seen: "Er brüllt." }, {}])), words = () => wordsOf(g.rt.content.timings.get("spiel").def, g.open());
  g.until(2900);
  assert.equal(words(), "Noch stimmt alles.");
  g.until(3200);
  assert.equal(words(), "Er brüllt.");
  g.shout(3300);
  while (g.open().phase !== "play") g.rt.tick(50);
  g.until(3200);
  assert.deepEqual([g.open().round, words()], [1, "Da stimmt etwas nicht."]);
});
