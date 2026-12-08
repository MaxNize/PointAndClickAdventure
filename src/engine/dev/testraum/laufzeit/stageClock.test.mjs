// Tests zur Uhr der Testraum-Laufzeit (FA-DEV-17): Eine Ausnahme in einem Frame beendet die Schleife nicht, die Meldung
// kommt mit Code `render.frame-failed` und nur einmal je Fehlerfolge.
import test from "node:test";
import assert from "node:assert/strict";
import { stageClock } from "./stageClock.ts";

/** Uhr von Hand: `frame(dt)` ruft den angemeldeten Frame. */
function manualClock() {
  let onFrame;
  return { clock: { start: (f) => ((onFrame = f), () => (onFrame = undefined)) }, frame: (dt) => onFrame?.(dt) };
}

test("FA-DEV-17: Ausnahme im Frame beendet die Schleife nicht und meldet render.frame-failed einmal je Folge", () => {
  const { clock, frame } = manualClock();
  const errors = [];
  const ticks = [];
  let broken = true;
  const stop = stageClock(clock, (e) => errors.push(e)).start((dt) => {
    if (broken) throw new Error("kaputtes Asset");
    ticks.push(dt);
  });
  frame(16);
  frame(16);
  assert.deepEqual(errors.map((e) => e.code), ["render.frame-failed"]);
  assert.match(errors[0].message, /kaputtes Asset/);
  broken = false;
  frame(17);
  assert.deepEqual(ticks, [17]);
  broken = true;
  frame(16);
  assert.equal(errors.length, 2);
  stop();
  frame(16);
  assert.equal(errors.length, 2);
});
