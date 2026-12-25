// Türfahrt gegen die gebaute Geometrie: Die Kamera samt den Ecken der vorderen Schnittebene hält auf der ganzen Fahrt
// Abstand zu Rahmen, Laibung, Flügel und beiden Raumhüllen. Der Grundriss kennt die Rahmen nicht, darum reicht transitPath.test.ts nicht.
import assert from "node:assert/strict";
import test from "node:test";
import type { Object3D} from "three";
import { Box3, MathUtils, PerspectiveCamera, Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { fullName } from "./assets.ts";
import { DOOR_SIZE, doorBetween } from "./doors.ts";
import { DOOR_LEAF, DOOR_VEIL } from "./greyAsset.ts";
import { createRoomFrame, METERS_PER_UNIT } from "./roomFrame.ts";
import { standardView } from "./standardView.ts";
import { builtGrips, put, readBuilt, REACH, solids, trianglesOf, type Solid } from "./testMeshes.ts";
import { content, worlds } from "./testWorld.ts";
import { planTransit } from "./transitPath.ts";
import { applyFov, arrivalGoal, lifted, standardGoal } from "./viewCamera.ts";

/** Kleinster erlaubter Abstand zu allem Gebauten (m) */
const MIN_WALL = 0.15;
/** So weit vor und hinter der Wand liegt die Kamera mindestens auf der Achse (m). */
const CENTERED = 0.4;
/** Seitenverhältnisse der Fenster */
const ASPECTS = { "16:9": 16 / 9, "21:9": 21 / 9, "4:3": 4 / 3 };
/** Vordere Schnittebene wie in startGame.ts */
const NEAR = 0.1;
/** So weit stehen Pfeiler und Leisten von der offenen Seite in den Raum (m). */
const FRONT_DEPTH = 0.6;
/** Der Flügel wird in so vielen Stellungen abgelegt. */
const LEAF_STEPS = 20;

const grips = new Map(await Promise.all([...worlds.values()].map(async (room) => [room.id, await builtGrips(room)] as const)));
const def = (id: string) => content.rooms.get(id)!.def;
const frames = new Map([...worlds].map(([id, w]) => [id, createRoomFrame(w.frame)]));
const shells = new Map(await Promise.all([...worlds.values()].map(async (room) => [room.id, put(await readBuilt(`${room.id}-huelle`), room, `${room.id}-huelle`)] as const)));

for (const room of worlds.values()) for (const [hotspot, { asset }] of Object.entries(room.doors)) {
  const { exit, walkTo } = def(room.id).hotspots![hotspot]!, from = room.id, to = exit!.room, spawn = def(to).spawns[exit!.spawn]!;
  test(`FA-E-31: ${from} → ${to}: Kamera und vordere Schnittebene halten ${MIN_WALL * 100} cm Abstand zu Rahmen, Flügel und Wänden`, async (t) => {
    const [a, b] = [frames.get(from)!, frames.get(to)!], door = doorBetween(worlds, from, to)!, start: Point = [walkTo.x, walkTo.y], end: Point = [spawn.x, spawn.y];
    const figures = [from, to].flatMap((id) => (def(id).characters ?? []).map((c) => frames.get(id)!.toWorld([c.x, c.y])));
    const planFor = (aspect: number) => planTransit({
      door, from, viewFrom: lifted(standardGoal(a, standardView(room), start), aspect), viewTo: lifted(arrivalGoal(b, standardView(worlds.get(to)!), worlds.get(to)!, end), aspect),
      hall: frames.get(door.back)!, approach: [a.toWorld(start)], floor: { walkable: def(to).walkable, frame: b }, end: b.toWorld(end), figures, posts: [from, to].flatMap((id) => grips.get(id)!),
    }), plan = planFor(16 / 9);
    const times = Array.from({ length: Math.ceil(plan.duration * 60) }, (_, i) => i / 60), way = new Box3().setFromPoints(times.map((s) => plan.camera(s).position)).expandByScalar(REACH + 0.2);

    /** Wände, hinter denen die Standardansicht steht */
    const fronts = ([[a, room], [b, worlds.get(to)!]] as const).flatMap(([frame, world]) => frame.edges.map((e) => {
      const gap = (v: Vector3) => { const [x, y] = frame.toPlan(v); return ((e.d - e.nx * x - e.ny * y) / Math.hypot(e.nx, e.ny)) * METERS_PER_UNIT; };
      return { gap, outward: frame.toWorld([e.nx, e.ny], 0).sub(frame.toWorld([0, 0], 0)).normalize(), open: gap(standardGoal(frame, standardView(world)).position) < 0 };
    }).filter((e) => e.open));

    const built = put(await readBuilt(asset), room, asset);
    let leaf: Object3D | undefined;
    built.traverse((o) => { if (fullName(o) === DOOR_LEAF) leaf = o; });
    assert.ok(door.open || leaf, `„${asset}“ hat keinen Knoten „${DOOR_LEAF}“`);
    const rest = leaf?.rotation.y ?? 0, home = leaf?.parent;
    // Der Flügel bewegt sich, alles andere steht. Der Lichtschleier einer immer offenen Tür verschwindet mit der Fahrt (stage.ts).
    leaf?.removeFromParent();
    built.traverse((o) => { if (fullName(o) === DOOR_VEIL) o.visible = false; });
    const still = solids([...trianglesOf(built, asset, way), ...[from, to].flatMap((id) => trianglesOf(shells.get(id)!, `${id}-huelle`, way))]);
    const leaves = new Map<number, ReturnType<typeof solids>>();
    const leafAt = (open: number) => {
      const step = Math.round(open * LEAF_STEPS);
      if (!leaf || !home) return undefined;
      if (!leaves.has(step)) {
        home.add(leaf);
        leaf.rotation.y = rest + (door.leaf * MathUtils.DEG2RAD * step) / LEAF_STEPS;
        leaf.updateWorldMatrix(true, true);
        leaves.set(step, solids(trianglesOf(leaf, `${asset}, Flügel`, way)));
        leaf.removeFromParent();
      }
      return leaves.get(step)!;
    };
    assert.ok(still.count > 5000, `nur ${still.count} Dreiecke am Weg, die Netze fehlen`);

    let worst = { distance: Infinity, what: "", where: "" };
    for (const [name, aspect] of Object.entries(ASPECTS)) {
      const camera = new PerspectiveCamera(34, aspect, NEAR, 60), ride = planFor(aspect);
      for (const sec of times) {
        const goal = ride.camera(sec);
        camera.position.copy(goal.position);
        camera.lookAt(goal.target);
        applyFov(camera, goal.fov);
        camera.updateMatrixWorld(true);
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new Vector3(x, y, -1).unproject(camera));
        // Durch die offene Seite des Raums muss die Kamera. Ihre Wand ist nur von innen zu sehen: Sie zählt, bis kein Bildrand mehr zu ihr zeigt.
        const passed = fronts.filter((f) => corners.every((c) => f.outward.dot(c.clone().sub(goal.position)) < 0));
        const unseen = ({ triangle: { a, b, c } }: Solid) => passed.some((f) => [a, b, c].every((v) => f.gap(v) < FRONT_DEPTH));
        for (const p of [goal.position, ...corners]) for (const near of [still.nearest(p, unseen), leafAt(plan.door(sec))?.nearest(p)]) {
          if (!near || near.distance >= worst.distance) continue;
          const v = goal.position.clone().sub(door.position), depth = v.dot(door.into);
          worst = { ...near, where: `bei ${sec.toFixed(2)} s, ${depth.toFixed(2)} m hinter der vorderen Wandfläche (Wand ${DOOR_SIZE.wall} m), Fenster ${name}` };
        }
      }
    }
    // Gerade Strecke: von kurz vor dem ersten bis kurz hinter den zweiten Rahmen auf der Achse, Blick geradeaus.
    const across = new Vector3(-door.into.z, 0, door.into.x), gates = times.map((s) => plan.camera(s)).filter(({ position }) => { const d = position.clone().sub(door.position).dot(door.into); return d > -CENTERED && d < DOOR_SIZE.wall + CENTERED; });
    assert.ok(gates.length > 10, "die Kamera fährt nicht durch die Tür");
    for (const { position, target } of gates) {
      assert.ok(Math.abs(position.clone().sub(door.position).dot(across)) <= 0.05, "die Kamera fährt nicht mitten durch die Tür");
      assert.ok(Math.abs(target.clone().sub(position).setY(0).normalize().dot(across)) < 0.02, "der Blick geht nicht geradeaus durch die Tür");
    }
    t.diagnostic(`kleinster Abstand ${(worst.distance * 100).toFixed(1)} cm zu „${worst.what}“ ${worst.where}`);
    assert.ok(worst.distance >= MIN_WALL, `${(worst.distance * 100).toFixed(1)} cm zu „${worst.what}“ ${worst.where}`);
  });
}
