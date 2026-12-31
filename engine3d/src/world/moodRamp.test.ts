// „Bewegung verringern“: Eine Bildstimmung kommt und geht nie schneller als 0,7 s, im Raum und in den Regeln des Spiels.
import assert from "node:assert/strict";
import test from "node:test";
import { createMoodMixer } from "../features/mood/mixer.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import { CALM_MS, moodRamp } from "./moodRamp.ts";

/** Wie lange eine Stimmung nach dem Umschalten noch wechselt (s) */
function lasts(read: (t: number) => number, target: number) {
  for (let t = 0; t < 3; t += 0.01) if (Math.abs(read(t) - target) < 1e-6) return Math.round(t * 100) / 100;
  return Infinity;
}

test("FA-E-83: Bei „Bewegung verringern“ dauert jeder Wechsel einer Stimmung mindestens 0,7 s, langsame bleiben, wie sie sind", () => {
  const both = (ms: number, offMs: number, calm: boolean) => {
    const ramp = moodRamp({ ms, offMs }, () => calm);
    ramp.set(true, 0);
    const up = lasts((t) => ramp.level(t), 1);
    ramp.set(false, 5);
    return [up, lasts((t) => ramp.level(5 + t), 0)];
  };
  assert.deepEqual(both(500, 120, false), [0.5, 0.12]);
  assert.deepEqual(both(500, 120, true), [CALM_MS / 1000, CALM_MS / 1000]);
  assert.deepEqual(both(1000, 2000, true), [1, 2]);
});

test("FA-E-83: Die ruhige Fassung gilt für Antriebe eines Raums und für Regeln des Spiels, beim Laden steht sie sofort", () => {
  const { worlds, content } = loadGame(GAMES.kapitel2), room = "kellerfluegel", dark = new Set(["k2.r07.schwarz"]);
  const drives = createRoomDrives(worlds.get(room)!, content.rooms.get(room)!.def, undefined, undefined, () => true), level = () => drives.moods.get("vorspann-schwarz") ?? 0;
  drives.sync({ flags: new Set(), inventory: new Map() }, { snap: true });
  drives.sync({ flags: dark, inventory: new Map() });
  drives.update(0.6);
  assert.ok(level() < 0.99);
  drives.update(0.11);
  assert.equal(level(), 1, "nach 700 ms ist es dunkel, vorher wechselt kein Raum");
  const mixer = createMoodMixer({ moods: new Map([["satt", { saturation: 2 }]]), rules: [{ mood: "satt", when: { flag: "k2.r07.schwarz" }, ms: 100 }] }, undefined, () => true);
  const at = (dt: number, flags: Set<string>) => mixer.update(dt, { room, picture: { exposure: 1, bloom: 0, vignette: 0, occlusion: 0 }, drives: new Map(), state: { flags, inventory: new Map() } }).grading.saturation;
  assert.equal(at(0, dark), 2);
  at(0, new Set());
  assert.ok(Math.abs(at(0.35, new Set()) - 1.5) < 1e-6);
});
