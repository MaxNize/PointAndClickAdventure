import assert from "node:assert/strict";
import test from "node:test";
import { createFrameGate, type FrameLimit } from "./frameGate.ts";

/** Läuft `count` Takte und gibt die Abstände der gezeichneten Bilder zurück. */
function run(hz: number, fps: FrameLimit, count: number, shake = 0): number[] {
  const gate = createFrameGate(0), drawn: number[] = [];
  for (let i = 1; i <= count; i++) { const ms = gate.tick((i * 1000) / hz + (i === count ? 0 : shake * Math.sin(i * 7)), fps); if (ms !== undefined) drawn.push(ms); }
  return drawn;
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

test("FA-E-38: Bildtakt 30: über 60 Takte genau 30 Bilder, und der Kern bekommt die volle Zeit", () => {
  for (const shake of [0, 2]) {
    const drawn = run(60, 30, 60, shake);
    assert.equal(drawn.length, 30, `Zittern ${shake} ms`);
    assert.ok(Math.abs(sum(drawn) - 1000) < 1e-6);
  }
});

test("FA-E-38: Bildtakt 60 lässt nichts aus, auch wenn der Schirm nicht genau 60 Hz hat", () => {
  for (const hz of [59.94, 60, 60.3]) for (const shake of [0, 1]) assert.equal(run(hz, 60, 600, shake).length, 600, `${hz} Hz, Zittern ${shake} ms`);
});

test("FA-E-38: 60 begrenzt schnellere Schirme auf jedes n-te Bild, mit gleichen Abständen", () => {
  for (const [hz, drawnHz] of [[60, 60], [75, 75], [120, 60], [144, 72], [240, 60]] as const) {
    const drawn = run(hz, 60, hz * 4).slice(30);
    assert.ok(Math.max(...drawn) - Math.min(...drawn) < 0.01, `${hz} Hz: ungleiche Abstände`);
    assert.ok(Math.abs(1000 / drawn[0]! - drawnHz) < 0.01, `${hz} Hz: ${1000 / drawn[0]!}`);
  }
});

test("FA-E-38: Unbegrenzt zeichnet jedes Bild des Schirms", () => {
  for (const hz of [60, 75, 120, 144]) assert.equal(run(hz, "unbegrenzt", hz * 4, 1).length, hz * 4, `${hz} Hz`);
});

test("FA-E-38: 30 auf einem schnelleren Schirm bleibt nahe 30 und gleichmäßig", () => {
  for (const hz of [75, 120, 144]) {
    const drawn = run(hz, 30, hz * 4).slice(30);
    assert.ok(Math.max(...drawn) - Math.min(...drawn) < 0.01, `${hz} Hz: ungleiche Abstände`);
    assert.ok(Math.abs(1000 / drawn[0]! - 30) < 8, `${hz} Hz: ${1000 / drawn[0]!}`);
  }
});

test("FA-E-38: Ist das Zeichnen langsamer als der Takt, wartet niemand zusätzlich", () => {
  assert.equal(run(25, 30, 50).length, 50);
});
