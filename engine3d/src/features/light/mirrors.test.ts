import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4 } from "three/webgpu";
import { createMirrors, type MirrorRoom } from "./mirrors.ts";
import { mirrorPlace } from "./roomMirror.ts";
import { ROOMS } from "./testRooms.ts";

/** Zwei Räume mit einer Lampe, die Aufnahme braucht drei Schritte. */
function setup() {
  const taken: string[] = [], level: Record<string, number> = { foyer: 1, werkstatt: 1 }, noise = { now: 0 }, sun = { glides: false }, palette = { version: 1 };
  const rooms = ["foyer", "werkstatt"].map((id): MirrorRoom => ({
    values: { ...ROOMS.find((r) => r.room === id)!, dim: undefined } as unknown as MirrorRoom["values"],
    drives: { shown: new Map(), lightLevel: (_, steady) => level[id]! + (steady ? 0 : noise.now) },
    gliding: () => sun.glides,
    palette: () => palette.version,
    shoot() { let left = 3; return { next() { if (--left) return true; taken.push(id); return false; } }; },
  }));
  const mirrors = createMirrors(rooms), run = (n: number, active = "foyer") => { for (let i = 0; i < n; i++) mirrors.update(active); };
  for (const id of ["foyer", "werkstatt"]) { const work = mirrors.first(id)!; while (work.next()); }
  taken.length = 0;
  return { taken, level, noise, mirrors, run, sun, palette };
}

test("FA-E-34: Spiegelung: Ohne Schalten bleibt die Aufnahme, auch bei flackerndem Licht", () => {
  const { taken, noise, run } = setup();
  for (let i = 0; i < 100; i++) { noise.now = Math.random(); run(4); }
  assert.deepEqual(taken, []);
});

test("FA-E-34: Spiegelung: Schaltet Licht, folgen Aufnahmen, zuletzt eine, wenn alles steht, dann keine mehr", () => {
  const { taken, level, run } = setup();
  for (let i = 0; i < 20; i++) { level.foyer = 1 - i / 19; run(6); }
  assert.ok(taken.length >= 5, `${taken.length} Aufnahmen während der Blende`);
  run(400);
  const all = taken.length;
  run(400);
  assert.equal(taken.length, all);
  assert.ok(taken.every((id) => id === "foyer"));
});

test("FA-E-34: Spiegelung: Auch ein Raum, den niemand sieht, wird nachgeholt, aber erst, wenn er steht. Während einer Fahrt ruht alles", () => {
  const { taken, level, mirrors, run } = setup();
  for (let i = 0; i < 20; i++) { level.werkstatt = 1 - i / 19; run(3); }
  assert.deepEqual(taken, []);
  mirrors.pause(true); run(100);
  assert.deepEqual(taken, []);
  mirrors.pause(false); run(30);
  assert.equal(taken[0], "werkstatt");
});

test("FA-E-34: Spiegelung: Die erste Aufnahme eines Raums macht erst fertig, was schon läuft, und beginnt dann selbst", () => {
  const { taken, level, mirrors, run } = setup();
  level.foyer = 0; run(2);
  const work = mirrors.first("werkstatt")!, steps = Array.from({ length: 5 }, () => work.next());
  assert.deepEqual([steps, taken], [[true, true, true, true, false], ["foyer", "werkstatt"]]);
});

test("FA-E-34: Spiegelung: Kasten aus dem Grundriss, nur die Rotunde ist rund", () => {
  const box = mirrorPlace({ height: 4.4 }, new Matrix4(), [5, 1.7, 2]), round = mirrorPlace({ height: 10.5, outline: Array.from({ length: 36 }, (_, i) => [1200 + 1200 * Math.cos((i * Math.PI) / 18), 1200 + 1200 * Math.sin((i * Math.PI) / 18)] as const) }, new Matrix4(), [6, 1.7, 6]);
  assert.deepEqual([box.low.toArray(), box.high.toArray().map((v) => +v.toFixed(6))], [[0, 0, 0], [9.6, 4.4, 5.4]]);
  assert.ok(box.radius > 100 && Math.abs(round.radius - 6) < 1e-6);
});

test("FA-E-34: Spiegelung: Solange die Sonne wandert, wartet die Aufnahme, danach kommt sie einmal", () => {
  const { taken, level, run, sun } = setup();
  sun.glides = true;
  for (let i = 0; i < 20; i++) { level.foyer = 1 - i / 25; run(3); }
  assert.deepEqual(taken, []);
  sun.glides = false;
  run(400);
  assert.ok(taken.length >= 1 && taken.length <= 2 && taken.every((id) => id === "foyer"), taken.join());
});

test("FA-E-55: Spiegelung: Nach einem Wechsel der Farbwelt kommt jeder Raum neu dran, während einer Fahrt erst danach", () => {
  const { taken, mirrors, run, palette } = setup();
  mirrors.pause(true); palette.version++; run(400);
  assert.deepEqual(taken, []);
  mirrors.pause(false); run(600);
  assert.deepEqual([...new Set(taken)].sort(), ["foyer", "werkstatt"]);
  taken.length = 0; run(600);
  assert.deepEqual(taken, []);
});
