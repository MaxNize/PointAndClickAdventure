import assert from "node:assert/strict";
import { test } from "node:test";
import { DOORS_MS } from "../../ui/title/gate.ts";
import { WORDMARK } from "../brand/wordmark.ts";
import { beatAt, DAWN, LEAVE, LEAVE_CHAPTER, lightAt, PACE, stageAt, type Beat } from "./pace.ts";
import { litFrom } from "./reach.ts";

/** Lässt den Ladebildschirm in Schritten von 0,1 s laufen */
function run(seconds: number, progress: (t: number) => number, rooms = 3): Beat[] {
  const beats: Beat[] = [{ turn: 0, closing: false, next: false }];
  for (let i = 1; i <= seconds * 10; i++) beats.push(beatAt(beats.at(-1)!, i / 10, progress(i / 10), rooms));
  return beats;
}

test("FA-E-40: Bei kurzer Ladezeit bleibt ein Raum stehen, und die Bilder des nächsten werden nicht geholt", () => {
  assert.deepEqual(run(PACE.first - PACE.fetch - 0.5, () => 0.4).at(-1), { turn: 0, closing: false, next: false });
});

test("FA-E-40: Bei langer Ladezeit kommt Raum um Raum. Vorher ist er geholt, und das Licht zieht sich zurück", () => {
  const beats = run(60, (t) => t / 80), turns = beats.map((b) => b.turn);
  assert.equal(turns.at(-1), 4);
  assert.ok(turns.every((n, i) => i === 0 || n - turns[i - 1]! <= 1 && n >= turns[i - 1]!));
  for (const [i, b] of beats.entries()) if (i > 0 && b.turn > beats[i - 1]!.turn) assert.ok(beats[i - 1]!.closing && beats[i - 1]!.next);
});

test("FA-E-40: Kurz vor dem Ende beginnt kein neuer Raum, ein begonnener Wechsel läuft zu Ende", () => {
  assert.equal(run(40, () => 0.95).at(-1)!.turn, 0);
  const late = run(PACE.first + 1, (t) => (t < PACE.first - 1 ? 0.5 : 1));
  assert.deepEqual(late.at(-1), { turn: 1, closing: false, next: false });
});

test("FA-E-40: Mit einem einzigen Raum wechselt nichts", () => {
  assert.equal(run(60, () => 0.2, 1).at(-1)!.turn, 0);
});

test("FA-E-40: Ohne Bild bleibt es dunkel. Mit Bild wird der Raum von selbst hell, ganz hell erst am Ende", () => {
  assert.equal(lightAt(false, 0.9), 0);
  assert.deepEqual([0, 0.5, 0.8, 1].map((p) => lightAt(true, p)), [DAWN, DAWN, 0.8, 1]);
});

test("FA-E-40: Nach dem Laden steht der Raum erst hell da, dann geht das Licht zurück, dann kommt der Titel", () => {
  const at = (ms: number) => stageAt(ms, LEAVE);
  assert.deepEqual([0, LEAVE.hold, LEAVE.hold + LEAVE.close, LEAVE.hold + LEAVE.close + LEAVE.fade].map(at), ["room", "closing", "fading", "over"]);
  assert.equal(LEAVE_CHAPTER.hold + LEAVE_CHAPTER.close + LEAVE_CHAPTER.fade, DOORS_MS, "sonst bricht die Blende vor dem Kapitel ab");
});

test("FA-E-40: Der Name leuchtet von der Mitte nach außen auf und steht vor dem Ende ganz im Licht", () => {
  const from = WORDMARK.letters.map((l) => litFrom((l.from + l.to) / 2 / WORDMARK.width));
  assert.ok(Math.min(...from) < 0.15 && Math.max(...from) > 0.85 && Math.max(...from) < 1, String(from));
  assert.ok(from[0]! > from[3]! && from.at(-1)! > from.at(-4)!);
});
