// Türfahrten durch jede Tür in beide Richtungen, gerechnet aus world3d und content3d. Neue Räume kommen von selbst dazu.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { insideBox, PLAN, planBox } from "./planWorld.ts";
import { DOOR_SIZE, doorBetween } from "./doors.ts";
import { createRoomFrame } from "./roomFrame.ts";
import { ASPECT, DEFAULT_VIEW, followed, followShift, standardView } from "./standardView.ts";
import { content, worlds } from "./testWorld.ts";
import { builtGrips } from "./testMeshes.ts";
import { CAMERA_SEC, floorPath, planTransit } from "./transitPath.ts";
import { arrivalGoal, fovFor, lifted, standardGoal } from "./viewCamera.ts";

const MAX_TURN = 150, MIN_FIGURE = 0.6, MIN_OBSTACLE = 25;
/** Beschleunigung der Kamera (m/s²) und ihres Blicks (Grad/s²). Ein Knick läge beim Zehnfachen. */
const MAX_PUSH = 25, MAX_SWING = 400;
const frames = new Map([...worlds].map(([id, w]) => [id, createRoomFrame(w.frame)]));
const grips = new Map(await Promise.all([...worlds.values()].map(async (room) => [room.id, await builtGrips(room)] as const)));
const def = (id: string) => content.rooms.get(id)!.def;
const degrees = (rad: number) => (rad * 180) / Math.PI;
/** Dinge an der Tür selbst: Durch die Öffnung führt der Weg ja, und die Rüstwand steht nur neben ihr. */
const AT_DOOR = /tuer/;

const RUNS = [...worlds.values()].flatMap((room) => Object.keys(room.doors).map((h) => {
  const exit = def(room.id).hotspots![h]!.exit!, { x, y } = def(room.id).hotspots![h]!.walkTo, spawn = def(exit.room).spawns[exit.spawn]!;
  return { from: room.id, to: exit.room, start: [x, y] as Point, end: [spawn.x, spawn.y] as Point };
}));

test("FA-E-31: jeder Ausgang hat eine Türfahrt", () => assert.equal(RUNS.length, [...content.rooms.values()].flatMap(({ def: d }) => Object.values(d.hotspots ?? {}).filter((h) => h.exit)).length));

for (const { from, to, start, end } of RUNS) {
  const [a, b] = [frames.get(from)!, frames.get(to)!], door = doorBetween(worlds, from, to)!, name = `${from} → ${to}`;
  const viewFrom = standardGoal(a, standardView(worlds.get(from)!), start), viewTo = arrivalGoal(b, standardView(worlds.get(to)!), worlds.get(to)!, end);
  const figures = [from, to].flatMap((id) => (def(id).characters ?? []).map((c) => frames.get(id)!.toWorld([c.x, c.y])));
  const plan = planTransit({ door, from, viewFrom, viewTo, hall: frames.get(door.back)!, approach: [a.toWorld(start)], floor: { walkable: def(to).walkable, frame: b }, end: b.toWorld(end), figures, posts: [from, to].flatMap((id) => grips.get(id)!) });
  const times = Array.from({ length: 501 }, (_, i) => (i / 500) * plan.duration), step = plan.duration / 500;
  /** Meter hinter der vorderen Wandfläche und Meter neben der Türmitte */
  const inDoor = (p: Vector3) => { const v = p.clone().sub(door.position); return { depth: v.dot(door.into), aside: Math.abs(v.dot(new Vector3(-door.into.z, 0, door.into.x))) }; };
  const look = (t: number) => { const { position, target } = plan.camera(t); return target.clone().sub(position).normalize(); };

  test(`FA-E-31: ${name}: Kamera beginnt auf der Standardansicht, endet dort oder an der Einfahrt und dreht höchstens ${MAX_TURN}° je Sekunde`, () => {
    for (const [got, want] of [[plan.camera(0), viewFrom], [plan.camera(plan.duration), viewTo]] as const) {
      assert.ok(got.position.distanceTo(want.position) < 1e-6 && got.target.distanceTo(want.target) < 1e-6 && Math.abs(got.fov - want.fov) < 1e-9);
    }
    let fastest = 0;
    for (const t of times.slice(1)) fastest = Math.max(fastest, degrees(look(t).angleTo(look(t - step))) / step);
    assert.ok(fastest < MAX_TURN, `Blick dreht mit ${fastest.toFixed(0)}° je Sekunde`);
  });

  test(`FA-E-31: ${name}: Kamera fährt durch die offene Tür und hält Abstand zu Figuren und Möbeln`, () => {
    let nearest = Infinity, passed = false;
    for (const t of times) {
      const { position: p } = plan.camera(t), { depth, aside } = inDoor(p);
      if (depth > -0.05 && depth < DOOR_SIZE.wall + 0.05) {
        passed = true;
        assert.ok(aside < DOOR_SIZE.width / 2 - 0.13 && p.y < 2.1 && plan.door(t) > 0.99, `in der Wand bei ${t.toFixed(2)} s: ${p.toArray()}, ${aside.toFixed(2)} m neben der Mitte`);
      }
      for (const f of [plan.walker(t).position, ...figures]) nearest = Math.min(nearest, Math.hypot(p.x - f.x, p.z - f.z));
      for (const id of [from, to]) for (const [what, box] of Object.entries(PLAN[id]!.objekte)) {
        const [x, y] = frames.get(id)!.toPlan(p);
        assert.ok(AT_DOOR.test(what) || !insideBox(planBox(box), [x, y, p.y * 100], MIN_OBSTACLE), `Kamera streift „${what}“ bei ${t.toFixed(2)} s`);
      }
    }
    assert.ok(passed, "die Kamera geht nicht durch die Tür");
    assert.ok(nearest > MIN_FIGURE, `kleinster Abstand zu einer Figur ${nearest.toFixed(2)} m`);
  });

  test(`FA-E-31: ${name}: die Tür ist im Bild, bis die Kamera hindurchgeht`, () => {
    for (const t of times) {
      const { position: p } = plan.camera(t), way = door.position.clone().addScaledVector(door.into, DOOR_SIZE.wall / 2).sub(p).setY(0), distance = way.length();
      if (t >= plan.thresholdAt || distance > 4 || distance < 1.2) continue;
      const off = degrees(look(t).setY(0).angleTo(way)), half = degrees(Math.atan(Math.tan((plan.camera(t).fov * Math.PI) / 360) * ASPECT));
      assert.ok(off < half, `Tür ${off.toFixed(0)}° neben der Bildmitte bei ${t.toFixed(2)} s`);
    }
    const { depth } = inDoor(plan.camera(plan.thresholdAt).position);
    assert.ok(Math.abs(depth - DOOR_SIZE.wall / 2) < 0.05, `Raumwechsel ${depth.toFixed(2)} m hinter der Wandfläche`);
  });

  test(`FA-E-31: ${name}: Lio läuft stetig durch die offene Tür an seinen neuen Platz`, () => {
    let last = plan.walker(0).position;
    for (const t of times) {
      const { position: p } = plan.walker(t), { depth, aside } = inDoor(p);
      assert.ok(p.distanceTo(last) < 0.03);
      if (depth > 0 && depth < DOOR_SIZE.wall) assert.ok(aside < 0.3 && plan.door(t) > 0.8);
      last = p;
    }
    assert.ok(last.distanceTo(b.toWorld(end)) < 1e-6);
    assert.equal(plan.door(0), 0);
    assert.ok(plan.door(plan.duration) < 1e-6);
  });

  test(`FA-E-31: ${name}: Fahrt ohne Knick, in der Öffnung mit gleichmäßigem Tempo`, (t) => {
    const dt = 1 / 120, at = (sec: number) => plan.camera(sec).position, speed = (sec: number) => at(sec + dt / 2).sub(at(sec - dt / 2)).divideScalar(dt);
    let push = 0, fastest = 0, turning = 0, rate = 0;
    for (let sec = dt; sec < plan.duration - dt; sec += dt) {
      push = Math.max(push, speed(sec + dt / 2).distanceTo(speed(sec - dt / 2)) / dt);
      fastest = Math.max(fastest, speed(sec).length());
      const next = degrees(look(sec + dt).angleTo(look(sec))) / dt;
      turning = Math.max(turning, Math.abs(next - rate) / dt);
      rate = next;
    }
    const inside = [-0.1, -0.05, 0, 0.05, 0.1].map((off) => speed(plan.thresholdAt + off).length());
    t.diagnostic(`höchstens ${fastest.toFixed(1)} m/s, ${push.toFixed(0)} m/s², Blick ${turning.toFixed(0)}°/s², in der Tür ${inside[0]!.toFixed(1)} m/s`);
    assert.ok(push < MAX_PUSH, `Kamera beschleunigt mit ${push.toFixed(0)} m/s²`);
    assert.ok(turning < MAX_SWING, `Blick beschleunigt mit ${turning.toFixed(0)}°/s²`);
    assert.ok(Math.max(...inside) - Math.min(...inside) < 0.05, `Tempo in der Tür: ${inside.map((v) => v.toFixed(2))}`);
  });

  test(`FA-E-31: ${name}: Lio lässt die Kamera vorbei, ohne in Möbeln zu stehen, und wartet nicht länger als nötig`, () => {
    for (const t of times.filter((sec) => sec > plan.thresholdAt - 1)) {
      const { position: p } = plan.walker(t), [x, y] = b.toPlan(p);
      for (const [what, box] of Object.entries(PLAN[to]!.objekte)) assert.ok(AT_DOOR.test(what) || !insideBox(planBox(box), [x, y, 60], 12), `Lio steht in „${what}“ bei ${t.toFixed(2)} s`);
    }
    assert.ok(plan.duration < CAMERA_SEC + 1, `die Fahrt dauert ${plan.duration.toFixed(2)} s`);
  });

  test(`FA-E-31: ${name}: aus einem Gespräch heraus geht Lio erst zur Tür, die Kamera wartet so lange`, () => {
    const spawn = Object.values(def(from).spawns)[0]!, approach = floorPath(a, [[spawn.x, spawn.y], start]);
    const long = planTransit({ door, from, viewFrom, viewTo, hall: frames.get(door.back)!, approach, end: b.toWorld(end), figures }), extra = (long.duration - plan.duration);
    const meters = approach.slice(1).reduce((s, p, i) => s + p.distanceTo(approach[i]!), 0);
    assert.ok(Math.abs(extra - meters / 1.6) < 1e-6, `${extra} s länger für ${meters} m`);
    assert.ok(long.camera(extra + 0.5).position.distanceTo(viewFrom.position) < 1e-6);
    assert.ok(long.duration > CAMERA_SEC);
  });
}

test("FA-E-31: Bildwinkel: bei 16:9 und breiter wie angegeben, bei 4:3 bleibt der waagerechte", () => {
  const across = (fov: number, aspect: number) => 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * aspect);
  for (const fov of [34, 42]) {
    assert.ok(Math.abs(fovFor(16 / 9, fov) - fov) < 1e-9);
    assert.equal(fovFor(21 / 9, fov), fov);
    assert.ok(Math.abs(across(fovFor(4 / 3, fov), 4 / 3) - across(fov, 16 / 9)) < 1e-9);
  }
});

test("FA-E-31: Bei schmalem Fenster liegt der untere Bildrand wie bei 16:9, ab 16:9 ist die Ansicht dieselbe", () => {
  const goal = { position: new Vector3(4.8, 2.5, 11.3), target: new Vector3(4.8, 1.75, 1.5), fov: 34 };
  const bottom = (g: typeof goal, aspect: number) => Math.atan2(g.position.y - g.target.y, Math.hypot(g.target.x - g.position.x, g.target.z - g.position.z)) + (fovFor(aspect, g.fov) * Math.PI) / 360;
  for (const aspect of [16 / 9, 21 / 9, 2.4]) assert.equal(lifted(goal, aspect), goal);
  for (const aspect of [4 / 3, 1.6]) {
    const to = lifted(goal, aspect);
    assert.ok(Math.abs(bottom(to, aspect) - bottom(goal, 16 / 9)) < 1e-9);
    assert.ok(Math.abs(to.target.distanceTo(to.position) - goal.target.distanceTo(goal.position)) < 1e-9);
  }
});

test("FA-E-31: Folgekamera: steht in der Mitte still, gleitet außen ohne Sprung mit, beide Seiten gleich", () => {
  const shift = (x: number) => followShift(DEFAULT_VIEW, x).x;
  for (const x of [2.4, 4.8, 7.2]) assert.ok(Math.abs(shift(x)) < 1e-9);
  assert.ok(Math.abs(shift(0.3) + 1.05) < 1e-9 && Math.abs(shift(9.3) - 1.05) < 1e-9);
  assert.ok(Math.abs(shift(2.39)) < 0.01);
});

test("FA-E-31: Folgekamera mit „ahead“ fährt mit nach hinten, der Blickpunkt bleibt", () => {
  const view = { ...DEFAULT_VIEW, follow: { ...DEFAULT_VIEW.follow, ahead: { from: 3.5, factor: 0.4 } } };
  assert.equal(followed(view, [960, 800]).position[2], 11.3);
  assert.ok(Math.abs(followed(view, [960, 100]).position[2] - (11.3 - 0.4 * 3)) < 1e-9);
  assert.deepEqual(followed(view, [960, 100]).target, view.target);
});
