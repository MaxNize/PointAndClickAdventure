import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import * as demoPlay from "../../../../tools/content/demoPlay.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { DEFAULTS, playStep, settle } from "./settle.ts";
import { MAX_WAIT_MS, toCommand } from "./steps.ts";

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

test("FA-E-65: Der Schritt `wait` lässt genau `ms` in kleinen Ticks vergehen und schickt keinen Befehl", () => {
  const ticks = [], rt = { state: { ended: false }, dispatch: () => assert.fail("ein Befehl"), tick: (ms) => ticks.push(ms) };
  assert.deepEqual(playStep(rt, { do: "wait", ms: 120 }, DEFAULTS), { ok: true });
  assert.deepEqual(ticks, [50, 50, 20]);
  assert.deepEqual(playStep(rt, { do: "wait", ms: MAX_WAIT_MS }, { tickMs: MAX_WAIT_MS }), { ok: true });
});

test("FA-E-65: `wait` braucht eine ganze Zahl bis zu einer Stunde, und nach dem Spielende vergeht keine Zeit mehr", () => {
  const rt = { state: { ended: false }, dispatch: () => assert.fail("ein Befehl"), tick: () => assert.fail("Zeit vergeht") };
  for (const ms of [undefined, null, "500", 0, -1, 1.5, NaN, MAX_WAIT_MS + 1]) {
    const { ok, message, error } = playStep(rt, { do: "wait", ms }, DEFAULTS);
    assert.deepEqual([ok, error], [false, undefined], String(ms));
    assert.match(message, /„ms“ ist .*1 bis 3600000/);
  }
  assert.equal(playStep({ ...rt, state: { ended: true } }, { do: "wait", ms: 50 }, DEFAULTS).error.code, "game.ended");
});

test("FA-E-65: Ein unbekanntes `do` nennt `wait` und `timing` mit, als Befehl gibt es ihn nicht", () => {
  assert.match(toCommand({ do: "warten" }).message, /unbekanntes „do“: "warten". Erlaubt: interact, .*, skip, wait, timing$/);
  assert.match(toCommand({ do: "wait", ms: 50 }).message, /kein Befehl/);
  assert.equal(playStep({ state: {} }, undefined, DEFAULTS).ok, false);
});

test("FA-E-65: Der Abspieler wartet im Lösungsweg, bis die Sanduhr abläuft, und keine Millisekunde früher", () => {
  const { files } = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")), start = [{ do: "exit", target: "hotspot-ausgang" }, { do: "interact", target: "hotspot-sanduhr", verb: "use" }];
  const play = (...more) => demoPlay.playWalkthrough(files, { schemaVersion: 1, steps: [...start, ...more] });
  const clock = ({ state }) => ["on", "9", "10"].filter((name) => state.flags.includes(`clock.glas.${name}`));
  const ends = [[], [{ do: "wait", ms: 29_999 }], [{ do: "wait", ms: 30_000 }], [{ do: "wait", ms: 300_000 }]].map((more) => clock(play(...more)));
  assert.deepEqual(ends, [["on"], ["on", "9"], ["9", "10"], ["9", "10"]]);
  const { failure } = play({ do: "wait", ms: 0 });
  assert.deepEqual([failure.code, failure.step], ["walkthrough.step-invalid", 2]);
  assert.match(failure.message, /^Schritt 3 .*: „ms“ ist 0/);
});
