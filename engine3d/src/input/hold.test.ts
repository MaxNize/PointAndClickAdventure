// Gedrückthalten zum Überspringen als Rechnung (FA-E-20): Zeiten, Ring und Hinweis.
import assert from "node:assert/strict";
import test from "node:test";
import { createHold, HINT_SEC, HOLD_SEC, TAP_SEC } from "./hold.ts";

const STEP = 1 / 60;
function setup(tap?: () => boolean) {
  const run = { now: "a" as string | undefined, skips: 0 };
  const hold = createHold({ now: () => run.now, skip: () => { run.skips++; }, ...(tap ? { tap } : {}) });
  const wait = (sec: number) => { const fills: number[] = []; for (let i = 0; i < Math.round(sec / STEP); i++) { hold.update(STEP); fills.push(hold.look.fill); } return fills; };
  return { run, hold, wait };
}

test("FA-E-20: Erst eine volle Sekunde Halten überspringt, genau einmal, der Ring füllt sich gleichmäßig", () => {
  const { run, hold, wait } = setup();
  hold.press();
  const fills = wait(HOLD_SEC - 0.05);
  assert.equal(run.skips, 0);
  assert.ok(fills.every((f, i) => Math.abs(f - (i + 1) * STEP) < 1e-9), "gleichmäßig");
  assert.ok(fills[5]! > 0 && hold.look.ring === 1, "sofort zu sehen");
  wait(3);
  assert.equal(run.skips, 1, "wer weiter hält, überspringt nicht noch etwas");
  hold.release(); wait(1);
  assert.deepEqual([run.skips, hold.busy], [1, false], "kein Hinweis danach, alles ausgeblendet");
});

test("FA-E-20: Vorher losgelassen läuft der Ring ohne Sprung zurück und nichts passiert", () => {
  const { run, hold, wait } = setup();
  for (const sec of [TAP_SEC + 0.1, HOLD_SEC - 0.05]) {
    hold.press(); wait(sec); hold.release();
    const back = wait(0.5);
    assert.ok(back.every((f, i) => !i || (f <= back[i - 1]! && back[i - 1]! - f < 0.08)) && back[0]! > sec - 0.1 && back.at(-1) === 0, `nach ${sec} s`);
    assert.deepEqual([run.skips, hold.busy], [0, false]);
  }
});

test("FA-E-20: Kurzes Drücken zeigt 2 s den Hinweis, beliebig oft gedrückt überspringt es nie", () => {
  const { run, hold, wait } = setup();
  hold.press(); wait(0.1); hold.release(); wait(0.2);
  assert.deepEqual([hold.look.text, hold.look.ring], [1, 1]);
  wait(HINT_SEC - 0.4);
  assert.equal(hold.look.text, 1);
  wait(0.6);
  assert.equal(hold.busy, false);
  for (let i = 0; i < 40; i++) { hold.press(); wait(0.1); hold.release(); wait(0.05); }
  assert.deepEqual([run.skips, hold.look.text], [0, 1]);
});

test("FA-E-20: Hat das kurze Drücken schon einen Satz beendet, bleibt der Hinweis weg. Beim Halten steht er dabei", () => {
  let taps = 0;
  const { run, hold, wait } = setup(() => { taps++; return true; });
  hold.press(); wait(0.1); hold.release(); wait(0.1);
  assert.deepEqual([taps, hold.look.text, run.skips], [1, 0, 0]);
  hold.press(); wait(0.5);
  assert.equal(hold.look.text, 1);
  hold.release();
  assert.equal(taps, 1, "länger gedrückt ist kein Klick");
});

test("FA-E-20: Endet oder wechselt, was läuft, zählt der alte Druck nicht für das Nächste", () => {
  for (const next of ["b", undefined]) {
    const { run, hold, wait } = setup();
    hold.press(); wait(0.8);
    run.now = next;
    wait(2);
    assert.deepEqual([run.skips, hold.busy], [0, false], `danach ${next}`);
    hold.release();
    assert.equal(hold.busy, false, "auch kein Hinweis");
    run.now = "b";
    hold.press(); wait(1.1);
    assert.equal(run.skips, 1, "ein neuer Druck schon");
  }
});
