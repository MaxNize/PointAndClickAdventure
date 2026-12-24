import assert from "node:assert/strict";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { actorClip, createClipClock } from "./clips.ts";
import { createRoomDrives } from "./drives.ts";
import { composeRooms } from "./room3d.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} statt ${b}`);
const flags = (...names: string[]) => ({ flags: new Set(names), inventory: new Map<string, number>() });

test("FA-E-31: Clip „hold“: vor, halb zurück, wieder vor, bei snap sofort im Endbild", () => {
  const c = createClipClock("hold", 1.8), steps: [boolean, number, number][] = [[true, 1, 1], [false, 0.6, 0.4], [true, 5, 1.8], [false, 5, 0]];
  for (const [on, dt, want] of steps) { c.set(on, false); c.update(dt); near(c.time, want); }
  c.set(true, true);
  near(c.time, 1.8);
});

test("FA-E-31: Clip „loop“ bringt seine Runde zu Ende, „once“ läuft je Einschalten einmal", () => {
  const loop = createClipClock("loop", 2);
  loop.set(true, false);
  loop.update(4.5);
  near(loop.time, 0.5);
  loop.set(false, false);
  loop.update(1);
  near(loop.time, 1.5);
  loop.update(1);
  near(loop.time, 0);
  const once = createClipClock("once", 1);
  once.set(true, true); // Beim Betreten ist es schon geschehen.
  near(once.time, 1);
  once.set(false, false);
  once.set(true, false);
  near(once.time, 0);
  once.update(0.4);
  once.set(true, false); // Ein zweiter Abgleich startet nicht neu.
  near(once.time, 0.4);
});

const base = {
  schemaVersion: 1, id: "saal", frame: { position: [0, 0, 0], rotationY: 0, height: 4 }, assets: [{ id: "vorhang" }],
  signals: { auf: { when: { flag: "offen" }, drives: [{ do: "clip", asset: "vorhang", clip: "auf", mode: "hold" }, { do: "pose", motion: "hut" }] } },
  phases: { auge: { rpm: 60, upSec: 0, downSec: 0 } },
  motions: { hut: { type: "pose", node: "pivot:hut", a: { sy: 0.2 }, b: { sy: 1 }, hz: 2, damping: 1 }, lid: { type: "cycle", node: "pivot:lid", phase: "auge", channel: "sy", keys: [[0, 1], [0.5, 0.1], [1, 1]] } },
  actors: { kolben: { clips: [{ for: "talk", clip: "spielen", when: { flag: "offen" } }, { for: "idle", clip: "wippen" }] } },
};
const { rooms, issues } = composeRooms({ "world3d/saal/base.json": base });
const room = rooms.get("saal")!.room;

test("FA-E-31: Drives stellen den Clip des Assets und skalieren die Höhe", () => {
  assert.deepEqual(issues, []);
  const drives = createRoomDrives(room, {} as Room, undefined, (asset, clip) => (asset === "vorhang" && clip === "auf" ? 1.8 : undefined));
  drives.sync(flags(), { snap: true });
  assert.deepEqual(drives.clips.map(({ asset, clip, time }) => [asset, clip, time]), [["vorhang", "auf", 0]]);
  near(drives.offsets.get("pivot:hut")!.sy, 0.2);
  drives.sync(flags("offen"));
  drives.update(0.5);
  near(drives.clips[0]!.time, 0.5);
  near(drives.offsets.get("pivot:lid")!.sy, 0.1);
  near(drives.offsets.get("pivot:lid")!.scale, 1);
  assert.equal(createRoomDrives(room, {} as Room).clips.length, 0, "ohne Asset gibt es keinen Clip");
});

test("FA-E-31: Figur: der erste Clip mit erfüllter Bedingung gilt, sonst keiner", () => {
  assert.equal(actorClip(room, "kolben", "talk", flags()), undefined);
  assert.equal(actorClip(room, "kolben", "talk", flags("offen")), "spielen");
  assert.equal(actorClip(room, "kolben", "idle", flags("offen")), "wippen");
  assert.equal(actorClip(room, "hubert", "idle", flags()), undefined);
});
