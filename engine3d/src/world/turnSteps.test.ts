// Umwenden: Der Körper dreht sich über dem stehenden Fuß. Der andere muss rechtzeitig aufsetzen, sonst wird der stehende mitgeschleift.
import assert from "node:assert/strict";
import { test } from "node:test";
import { wrapAngle } from "./follow.ts";
import { walkingFigure } from "./testWalk.ts";

const SPEEDS = [1.1, 1.6], TURNS = [Math.PI / 2, -2, 2.3, -2.7, 3.1], LENGTHS = [0.9, 1.05, 1.2, 1.35, 1.5, 1.65];

/** Geht `length` geradeaus und wendet sich dort um `turn`, im Stand (`stays`) oder gleich wieder im Gehen. */
function turnAfter(length: number, turn: number, speed: number, fps: number, stays: boolean) {
  const figure = walkingFigure(), dt = 1 / fps, there = Math.ceil((length / speed) * fps);
  let slip = 0, sink = 0, seconds = 0;
  figure.step(dt);
  if (stays) figure.face(turn);
  figure.go([[0, length]], speed);
  for (let i = 0; i < there + 1.5 * fps; i++) {
    if (i === there && !stays) { figure.face(turn); figure.go([[1.2 * Math.sin(turn), length + 1.2 * Math.cos(turn)]], speed); }
    const now = figure.step(dt);
    slip = Math.max(slip, now.slip); sink = Math.max(sink, -now.low);
    if (i >= there && Math.abs(wrapAngle(turn - figure.walker.yaw)) > 0.05) seconds = (i - there + 1) * dt;
  }
  return { slip, sink, seconds };
}

for (const fps of [20, 30, 60]) for (const stays of [true, false]) test(`FA-E-35: Wendet sich eine Figur ${stays ? "bei der Ankunft" : "im Gehen"} um, rutscht der stehende Fuß höchstens 1 cm, ${fps} Bilder je Sekunde`, () => {
  for (const speed of SPEEDS) for (const turn of TURNS) for (const length of LENGTHS) {
    const r = turnAfter(length, turn, speed, fps, stays), where = `${length} m mit ${speed} m/s, dann ${turn.toFixed(1)}`;
    assert.ok(r.slip <= 0.01, `${where}: rutscht ${r.slip}`);
    assert.ok(r.sink < 0.012, `${where}: steckt im Boden ${r.sink}`);
    assert.ok(r.seconds < 0.75, `${where}: wendet ${r.seconds} s lang`);
  }
});

test("FA-E-35: Eine Kehre im Gehen hält kurz an, eine Ecke nicht", () => {
  const slowest = (turn: number) => {
    const figure = walkingFigure(), speed = 1.6;
    let least = speed;
    figure.go([[0, 2], [2 * Math.sin(turn), 2 + 2 * Math.cos(turn)]], speed);
    for (let i = 0; i < 2 * 60; i++) { figure.step(1 / 60); if (figure.walker.position.z > 1) least = Math.min(least, figure.walker.speed); }
    return least / speed;
  };
  assert.ok(slowest(2.2) < 0.25, `Kehre: ${slowest(2.2)}`);
  assert.ok(slowest(Math.PI / 2) > 0.6, `Ecke: ${slowest(Math.PI / 2)}`);
});
