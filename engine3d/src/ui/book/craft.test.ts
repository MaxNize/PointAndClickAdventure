// Herstellen auf der Seite (FA-G-01): Reihenfolge und Dauer von Haken, Trank und Bestand, dazu die Geräusche im selben Takt.
import assert from "node:assert/strict";
import test from "node:test";
import { BLOCKS } from "../../features/sound/blocks/index.ts";
import { createSoundBoard, type Note } from "../../features/sound/board.ts";
import { levelTime } from "./ink/liquid.ts";
import { CRAFT_FROM, RISES, ticksAt } from "./ink/read.ts";
import { BOOK_SOUNDS, craftCues, createBookSounds, CUES, reached } from "./sounds.ts";

test("FA-G-01: erst die Haken, dann steigt der Trank, nach höchstens 1,5 s steht alles da", () => {
  for (const many of [1, 2, 4]) {
    const ticks = ticksAt(many);
    assert.equal(ticks[0], CRAFT_FROM);
    ticks.forEach((at, i) => assert.ok(at < RISES[1] && (i === 0 || at > ticks[i - 1]!)));
    assert.ok(ticks[0]! < RISES[0]);
  }
  assert.equal(reached(CRAFT_FROM), 0);
  assert.ok(reached(1) <= 1.5, `${reached(1).toFixed(2)} s`);
});

test("FA-G-01: der Spiegel steigt von unten nach oben, schwankt unterwegs und steht am Ende gerade", () => {
  for (const x of [0, 40, 97, 160]) {
    assert.deepEqual([levelTime(0, x), levelTime(1, x)], [0, 1]);
    for (let up = 0.2; up <= 1; up += 0.05) assert.ok(levelTime(up, x) > levelTime(up - 0.2, x), `bei ${up.toFixed(2)} fällt er`);
  }
  const half = Array.from({ length: 160 }, (_, x) => levelTime(0.5, x));
  assert.ok(Math.max(...half) - Math.min(...half) > 0.02, "unterwegs ist er eine gerade Linie");
});

/** Lässt den Ablauf laufen und schreibt mit, was klingt. */
function listen(cues: (typeof CUES)[keyof typeof CUES] | ReturnType<typeof craftCues>, stopAt = Infinity) {
  const board = createSoundBoard(), sounds = createBookSounds(board), heard: { at: number; note: Note }[] = [], stopped: string[] = [];
  sounds.start("x", cues);
  for (let t = 0; t < 4; t += 1 / 60) {
    if (t >= stopAt) { sounds.stop("x"); stopAt = Infinity; }
    sounds.update(1 / 60);
    board.flush(t, (note) => { heard.push({ at: t, note }); return { stop: () => void stopped.push(note.key) } as never; });
  }
  return { heard, stopped };
}
test("FA-G-03: jeder Baustein des Buchs ist da, jedes Geräusch klingt einmal und zur rechten Zeit", () => {
  for (const block of BOOK_SOUNDS) assert.ok(BLOCKS[block], block);
  for (const cues of [...Object.values(CUES), craftCues(3)]) {
    const { heard } = listen(cues);
    assert.deepEqual(heard.map(({ note }) => note.key), [...cues].sort((a, b) => a[0] - b[0]).map(([, block]) => block));
    for (const { note } of heard) assert.equal(note.block, true);
  }
  assert.ok(CUES.write.length <= 3, "die Feder kratzt nicht durchgehend");
});

test("FA-G-03: wer abkürzt, hört weder den Rest noch das, was gerade klingt", () => {
  const { heard, stopped } = listen(CUES.first, 0.8);
  assert.deepEqual(heard.map(({ note }) => note.key), ["buch-steigt", "buch-schliesse"]);
  assert.deepEqual(stopped, ["buch-steigt", "buch-schliesse"]);
});
