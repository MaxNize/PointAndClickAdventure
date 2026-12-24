import assert from "node:assert/strict";
import test from "node:test";
import { Group, Vector3 } from "three";
import plan from "../../tools/content3d/grundriss.json" with { type: "json" };
import { ASSET_BOXES, greyBoxes, hotspotAsset, planPlace } from "./greybox.ts";
import { PLAN, planAnnex, planDoors, planFrame, planView } from "./planWorld.ts";
import { assetPose, createRoomFrame, sharedAssets } from "./roomFrame.ts";
import { worlds } from "./testWorld.ts";

const ids = [...worlds.keys()], rooms = Object.fromEntries(worlds), frames = Object.fromEntries(ids.map((id) => [id, createRoomFrame(rooms[id]!.frame)]));
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} statt ${b}`);

test("FA-E-31: RoomFrame: Hin- und Rückrechnung treffen denselben Punkt, in jedem Raum", () => {
  for (const id of ids) for (const p of [[0, 0], [1920, 1080], [800, 720], [1720.5, 330.25]] as [number, number][]) {
    const back = frames[id]!.toPlan(frames[id]!.toWorld(p, 1.7));
    near(back[0], p[0]);
    near(back[1], p[1]);
    near(frames[id]!.toWorld(p, 1.7).y, 1.7);
  }
});

const turned = createRoomFrame({ position: [6, 0.5, -2], rotationY: -58, height: 3, outline: [[0, 0], [800, 0], [1000, 600], [-200, 600]],
  floor: [{ area: [[0, 0], [800, 0], [800, 200], [0, 200]], h: 0.9 }, { area: [[0, 200], [100, 200], [100, 400], [0, 400]], from: { y: 200, h: 0.9 }, to: { y: 400, h: 0 }, steps: 6 }] });

test("FA-E-31: RoomFrame: ein schräger Raum dreht wie rotation.y in three, hin und zurück", () => {
  const group = new Group();
  group.position.set(6, 0.5, -2);
  group.rotation.y = (-58 * Math.PI) / 180;
  group.updateMatrixWorld();
  for (const p of [[0, 0], [700, 100], [-50, 590]] as [number, number][]) {
    near(turned.toWorld(p, 1.2).distanceTo(new Vector3(p[0] * 0.005, 1.2, p[1] * 0.005).applyMatrix4(group.matrixWorld)), 0);
    const back = turned.toPlan(turned.toWorld(p, 1.2));
    near(back[0], p[0]);
    near(back[1], p[1]);
  }
  near(new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), turned.yawOf("right")).distanceTo(turned.toWorld([1, 0], 0).sub(turned.toWorld([0, 0], 0)).normalize()), 0);
});

test("FA-E-31: RoomFrame: ohne Höhe steht ein Punkt auf dem Boden, auch auf Podest und Treppe", () => {
  for (const [p, h] of [[[400, 100], 0.9], [[50, 300], 0.45], [[50, 399.99], 0], [[400, 300], 0]] as [[number, number], number][]) {
    near(turned.floorAt(p), h, 1e-4);
    near(turned.toWorld(p).y, 0.5 + h, 1e-4);
  }
  near(turned.toWorld([400, 100], 0).y, 0.5);
});

test("FA-E-31: Jede Tür steht aus beiden Räumen gesehen an derselben Stelle und liegt dort, wo der Grundriss sie nennt", () => {
  const doors = Object.entries(plan.tueren);
  assert.deepEqual(sharedAssets(worlds.values()).sort(), doors.map(([id]) => id).sort());
  for (const [id, { mitte, winkel }] of doors) for (const room of worlds.values()) {
    const placed = room.assets.find((a) => a.id === id);
    if (!placed) continue;
    const { position, rotationY } = assetPose(room.frame, placed);
    assert.ok(position.distanceTo(new Vector3(...(mitte as [number, number, number]))) < 0.002, `${id} in ${room.id}: ${position.toArray()}`);
    near(rotationY, (-winkel * Math.PI) / 180, 1e-4);
  }
});

test("FA-E-31: RoomFrame: Blickrichtungen drehen +Z in die richtige Richtung, auch im gedrehten Raum", () => {
  const steps = { front: [0, 1], back: [0, -1], right: [1, 0], left: [-1, 0] } as const;
  for (const id of ids) for (const [facing, [dx, dy]] of Object.entries(steps)) {
    const look = new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), frames[id]!.yawOf(facing as keyof typeof steps));
    const step = frames[id]!.toWorld([dx, dy]).sub(frames[id]!.toWorld([0, 0])).normalize();
    near(look.distanceTo(step), 0, 1e-9);
  }
});

test("FA-E-31: base.json: Asset-Liste und Lagen folgen dem Grundriss", () => {
  for (const id of ids) {
    assert.deepEqual(rooms[id]!.assets.map((a) => a.id).sort(), Object.keys(ASSET_BOXES[id]!).sort());
    // Drehungen nennt der Grundriss nur für schräg stehende Kästen und Türen.
    for (const a of rooms[id]!.assets) {
      const place = planPlace(id, a.id);
      assert.deepEqual(a.at, place.at, `${id}: „at“ von ${a.id} weicht vom Grundriss ab`);
      if (place.rotationY) assert.equal(a.rotationY, place.rotationY, `${id}: „rotationY“ von ${a.id} weicht vom Grundriss ab`);
    }
    assert.deepEqual(rooms[id]!.frame, planFrame(PLAN[id]!), `${id}: „frame“ weicht vom Grundriss ab`);
    const doors = planDoors(id);
    assert.deepEqual(rooms[id]!.doors, Object.fromEntries(doors.map((d) => [d.hotspot, d.def])), `${id}: „doors“ weicht vom Grundriss ab`);
    for (const { def, at, rotationY } of doors) {
      const placed = rooms[id]!.assets.find((a) => a.id === def.asset)!;
      assert.deepEqual([placed.at, placed.rotationY], [at, rotationY], `${id}: Lage von ${def.asset} weicht vom Grundriss ab`);
    }
    assert.deepEqual(rooms[id]!.cameras.standard, planView(PLAN[id]!), `${id}: „cameras.standard“ weicht vom Grundriss ab`);
    assert.deepEqual(rooms[id]!.annex, planAnnex(PLAN[id]!), `${id}: „annex“ weicht vom Grundriss ab`);
    for (const a of Object.values(PLAN[id]!.anbau ?? {})) assert.deepEqual(rooms[id]!.cameras[a.ansicht], planView(a), `${id}: „cameras.${a.ansicht}“ weicht vom Grundriss ab`);
  }
});

test("FA-E-31: Graukasten: jedes Objekt gehört zu genau einem Asset, jeder Hotspot hat eines", () => {
  for (const id of ids) {
    const names = greyBoxes(id).map((b) => b.name);
    assert.deepEqual(names.filter((n) => !n.startsWith("hotspot-")).sort(), Object.keys(PLAN[id]!.objekte).sort());
    for (const h of Object.keys(PLAN[id]!.hotspots)) assert.ok(hotspotAsset(id, h), `${id}: ${h} hat kein Asset`);
    assert.equal(names.length, new Set(names).size);
  }
  const door = greyBoxes("werkstatt").find((b) => b.hotspot === "hotspot-tuer-foyer")!;
  assert.equal(door.solid, false, "die Türöffnung bleibt frei");
  assert.equal(greyBoxes("werkstatt").find((b) => b.hotspot === "hotspot-siegelpresse")!.solid, true);
});
