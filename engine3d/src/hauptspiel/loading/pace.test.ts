import assert from "node:assert/strict";
import { test } from "node:test";
import { beatAt, lightAt, PACE, type Beat } from "./pace.ts";

/** Lässt den Ladebildschirm in Schritten von 0,1 s laufen */
function run(seconds: number, progress: (t: number) => number, rooms = 3): Beat[] {
  const beats: Beat[] = [{ turn: 0, closing: false }];
  for (let i = 1; i <= seconds * 10; i++) beats.push(beatAt(beats.at(-1)!, i / 10, progress(i / 10), rooms));
  return beats;
}

test("FA-E-40: Bei kurzer Ladezeit bleibt ein Raum stehen", () => {
  assert.deepEqual(run(PACE.first - PACE.close - 0.5, () => 0.4).at(-1), { turn: 0, closing: false });
});

test("FA-E-40: Bei langer Ladezeit kommt Raum um Raum, vorher zieht sich das Licht zurück", () => {
  const beats = run(60, (t) => t / 80), turns = beats.map((b) => b.turn);
  assert.equal(turns.at(-1), 4);
  assert.ok(turns.every((n, i) => i === 0 || n - turns[i - 1]! <= 1 && n >= turns[i - 1]!));
  for (const [i, b] of beats.entries()) if (i > 0 && b.turn > beats[i - 1]!.turn) assert.ok(beats[i - 1]!.closing);
});

test("FA-E-40: Kurz vor dem Ende beginnt kein neuer Raum, ein begonnener Wechsel läuft zu Ende", () => {
  assert.equal(run(40, () => 0.95).at(-1)!.turn, 0);
  const late = run(PACE.first + 1, (t) => (t < PACE.first - 1 ? 0.5 : 1));
  assert.deepEqual(late.at(-1), { turn: 1, closing: false });
});

test("FA-E-40: Der Raum wird auch bei langer Ladezeit nach wenigen Sekunden hell, ganz hell erst am Ende", () => {
  const levels = Array.from({ length: 601 }, (_, i) => lightAt(i / 10, i / 600));
  assert.ok(levels.every((v, i) => i === 0 || v >= levels[i - 1]!));
  assert.ok(lightAt(5, 5 / 60) > 0.6 && lightAt(30, 0.5) < 0.7);
  assert.equal(lightAt(60, 1), 1);
  assert.equal(lightAt(0.1, 1), 1);
});

test("FA-E-40: Mit einem einzigen Raum wechselt nichts", () => {
  assert.equal(run(60, () => 0.2, 1).at(-1)!.turn, 0);
});
