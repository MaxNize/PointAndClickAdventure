import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { doorBetween } from "../world/doors.ts";
import { createRoomFrame } from "../world/roomFrame.ts";
import { standardView } from "../world/standardView.ts";
import { content, worlds } from "../world/testWorld.ts";
import { planTransit } from "../world/transitPath.ts";
import { applyFov, arrivalGoal, standardGoal, type CameraGoal } from "../world/viewCamera.ts";
import { createCutWatch } from "./cut.ts";

const show = (camera: PerspectiveCamera, { position, target, fov }: CameraGoal) => { camera.position.copy(position); camera.lookAt(target); applyFov(camera, fov); };

test("FA-E-33: Keine Türfahrt gilt als Schnitt, auch nicht mit doppeltem Tempo bei 20 Bildern je Sekunde oder einfachem bei 10", () => {
  let rides = 0;
  for (const room of worlds.values()) for (const [hotspot] of Object.entries(room.doors)) {
    const { exit, walkTo } = content.rooms.get(room.id)!.def.hotspots![hotspot]!, to = worlds.get(exit!.room)!, spawn = content.rooms.get(to.id)!.def.spawns[exit!.spawn]!;
    const [a, b] = [createRoomFrame(room.frame), createRoomFrame(to.frame)], door = doorBetween(worlds, room.id, to.id)!, start: Point = [walkTo.x, walkTo.y], end: Point = [spawn.x, spawn.y];
    const plan = planTransit({
      door, from: room.id, viewFrom: standardGoal(a, standardView(room), start), viewTo: arrivalGoal(b, standardView(to), to, end),
      hall: createRoomFrame(worlds.get(door.back)!.frame), approach: [a.toWorld(start)], end: b.toWorld(end), figures: [], posts: [],
    });
    const camera = new PerspectiveCamera(34, 16 / 9), jumped = createCutWatch(camera);
    for (let t = 0; t <= plan.duration; t += 0.1) { show(camera, plan.camera(t)); assert.equal(jumped(), false, `${room.id} → ${to.id} bei ${t.toFixed(1)} s`); }
    rides++;
  }
  assert.ok(rides >= 8, `nur ${rides} Fahrten`);
});

test("FA-E-33: Jeder Schnitt im Gespräch wird erkannt, vom Raum auf den Sprecher und zwischen den Sprechern", () => {
  let cuts = 0;
  for (const room of worlds.values()) {
    const frame = createRoomFrame(room.frame), wide = standardView(room);
    const views = Object.entries(room.cameras).filter(([name]) => name.startsWith("gespraech-")).map(([name, v]) => [name, standardGoal(frame, { ...wide, ...v } as typeof wide)] as const);
    const talk = (name: string) => name.replace(/(-knoten)?-[^-]+$/, "");
    for (const [name, view] of views) for (const [other, from] of [["Raum", standardGoal(frame, wide)] as const, ...views.filter(([o]) => o !== name && talk(o) === talk(name))]) {
      const camera = new PerspectiveCamera(34, 16 / 9), jumped = createCutWatch(camera);
      show(camera, from);
      jumped();
      show(camera, view);
      assert.equal(jumped(), true, `${room.id}: ${other} → ${name}`);
      assert.equal(jumped(), false, "Nur im Bild des Schnitts");
      cuts++;
    }
  }
  assert.ok(cuts > 10, `nur ${cuts} Schnitte`);
});

test("FA-E-33: Das erste Bild ist kein Schnitt, ein Sprung im Bildwinkel schon", () => {
  const camera = new PerspectiveCamera(34, 16 / 9), jumped = createCutWatch(camera);
  show(camera, { position: new Vector3(3, 1, 9), target: new Vector3(3, 1, 0), fov: 34 });
  assert.equal(jumped(), false);
  show(camera, { position: new Vector3(3, 1, 9), target: new Vector3(3, 1, 0), fov: 20 });
  assert.equal(jumped(), true);
});
