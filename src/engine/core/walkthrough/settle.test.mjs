import assert from "node:assert/strict";
import test from "node:test";
import * as demoPlay from "../../../../tools/content/demoPlay.mjs";
import { DEFAULTS, settle } from "./settle.ts";

/** Eine Laufzeit, in der nach `ms` Spielzeit kein Skript mehr läuft */
const busyFor = (ms, busyAt = 0) => {
  let t = 0;
  return { state: { ended: false, dialog: undefined, player: { path: busyAt > 0 ? [[1, 1]] : [] } }, get busy() { return t >= busyAt && t < ms; }, get t() { return t; }, tick(d) { t += d; if (t >= ms) this.state.player.path = []; } };
};

test("FA-DEV-30: Warten bis zur Ruhe tickt genau so lange, wie etwas läuft", () => {
  const rt = busyFor(1000), idle = busyFor(0);
  assert.deepEqual([settle(rt, DEFAULTS), rt.t], [true, 1000]);
  assert.deepEqual([settle(idle, DEFAULTS), idle.t], [true, 0]);
});

test("FA-DEV-30: Mit `untilBusy` hält es an, sobald ein Skript läuft, und nach der Obergrenze gibt es auf", () => {
  const rt = busyFor(1000, 200), stuck = busyFor(Infinity);
  assert.deepEqual([settle(rt, DEFAULTS, true), rt.t], [true, 200]);
  assert.deepEqual([settle(stuck, { tickMs: 50, maxStepMs: 500 }), stuck.t], [false, 500]);
});

test("FA-DEV-30: Der Abspieler reicht das Warten des Kerns weiter, es gibt keine zweite Fassung", () => {
  assert.equal(demoPlay.settle, settle);
  assert.equal(demoPlay.DEFAULTS, DEFAULTS);
});
