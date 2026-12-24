// Folgekamera und Kamerapult ohne Browser: Grenzen des Drehens in allen Räumen, Ruhelage, Vorrang und Übergänge.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { insideBox, PLAN, planBox } from "../../world/planWorld.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { annexAt } from "../../world/roomShape.ts";
import { standardView, viewAt } from "../../world/standardView.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { goalAt, standardGoal, type CameraGoal } from "../../world/viewCamera.ts";
import { createCompareCamera } from "./compareCamera.ts";
import { createDesk } from "./desk.ts";
import { createFollowCamera, inWall, LIMITS, REST_SEC, turned } from "./follow.ts";

const ROOMS = [...worlds.values()].map((world) => {
  const { def } = content.rooms.get(world.id)!, frame = createRoomFrame(world.frame);
  const stands: Point[] = [...Object.values(def.spawns), ...Object.values(def.hotspots ?? {}).map((h) => h.walkTo)].map(({ x, y }) => [x, y]);
  const figures = (def.characters ?? []).map((c) => frame.toWorld([c.x, c.y]));
  return { id: world.id, world, frame, view: standardView(world), stands, figures };
});
/** Hubert mit Mütze und einer Handbreit Luft (m): Darüber schwebt die Kamera an niemandem vorbei. */
const TALLEST = 2.1;
test("FA-E-37: galerie: Laden im Gemälde setzt sofort die Innenansicht", () => {
  const room = ROOMS.find((r) => r.id === "galerie")!, at: Point = [940, -700], got = createFollowCamera().update(0, room, room.frame.toWorld(at));
  assert.ok(near(got, goalAt(room.frame, room.world, at)) < 1e-9 && room.frame.toPlan(got.position)[1] < -1700);
});
const near = (a: CameraGoal, b: CameraGoal) => Math.max(a.position.distanceTo(b.position), a.target.distanceTo(b.target));

for (const { id, world, frame, stands, figures } of ROOMS) test(`FA-E-37: ${id}: gedreht und gezoomt steht die Kamera nie in Wand, Möbel oder Figur`, () => {
  // Die Wanderer im Gemälde sind Hotspots, für die Kamera aber Figuren.
  const people = [...figures, ...Object.entries(PLAN[id]!.hotspots).filter(([n]) => n.includes("wanderer")).map(([, { box: [x0, x1, y0, y1] }]) => frame.toWorld([(x0! + x1!) / 2, (y0! + y1!) / 2]))];
  const inside = Object.values(world.annex ?? {}).map(({ yaw }) => yaw!), way: Point[] = inside.length ? Array.from({ length: 23 }, (_, i) => [i % 2 ? 1120 : 800, -170 - i * 100]) : [];
  for (const stand of [...stands, ...way]) for (const zoom of [LIMITS.near, 0.75, 1, LIMITS.far]) for (const pitch of [LIMITS.down, 0, LIMITS.up]) for (const turn of [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1]) {
    const view = viewAt(world, stand), yaw = turn * (annexAt(world.annex, stand) === undefined ? LIMITS.yaw : inside[0]!);
    const body = frame.toWorld(stand), { position: p } = turned(standardGoal(frame, view, stand), { yaw, pitch, zoom }, body.clone().setY(body.y + 1.15)), [x, y] = frame.toPlan(p);
    const where = `Lio ${stand}, ${yaw}°/${pitch}°, Abstand ${zoom}: Kamera ${x.toFixed(0)}/${y.toFixed(0)}, ${p.y.toFixed(2)} m`;
    assert.ok(!inWall(frame, view, p), `in der Wand: ${where}`);
    assert.ok(p.y > 0.5, `am Boden: ${where}`);
    for (const [what, box] of Object.entries(PLAN[id]!.objekte)) assert.ok(!insideBox(planBox(box), [x, y, p.y * 100], 15), `in „${what}“: ${where}`);
    for (const f of [body, ...people]) assert.ok(p.y > f.y + TALLEST || Math.hypot(f.x - p.x, f.z - p.z) > 0.6, `an einer Figur: ${where}`);
  }
});

for (const room of ROOMS) test(`FA-E-37: ${room.id}: nach Drehen und Zoomen kehrt die Kamera genau auf die Standardansicht zurück`, () => {
  const follow = createFollowCamera(), body = room.frame.toWorld(room.stands[0]!), home = standardGoal(room.frame, room.view, room.stands[0]!);
  const run = (sec: number) => { let g = home; for (let t = 0; t < sec; t += 1 / 60) g = follow.update(1 / 60, room, body); return g; };
  assert.ok(near(run(1), home) < 1e-9);
  follow.steer({ yaw: 90, pitch: 5, zoom: 0.4 });
  assert.ok(near(run(1), home) > 1);
  assert.equal(follow.turn.yaw, LIMITS.yaw);
  assert.ok(near(run(REST_SEC + 3), home) < 1e-9);
});

test("FA-E-37: Kamerapult: Rang entscheidet, Fahrten sind stetig, die Rückfahrt endet auf der Folgekamera", () => {
  const shot = (x: number): CameraGoal => ({ position: new Vector3(x, 0, 0), target: new Vector3(x, 0, -1), fov: 40 });
  const desk = createDesk(() => shot(0)), x = (dt = 0) => desk.update(dt).position.x;
  const talk = desk.claim("dialog", 10), scene = desk.claim("szene", 20);
  assert.equal(desk.owner, undefined); // ein Platz ohne Bild führt nicht
  talk.cut(shot(5));
  assert.equal(x(), 5);
  scene.move({ to: shot(9), sec: 1 });
  assert.equal(x(), 5);
  assert.equal(x(0.5), 7);
  assert.ok(!scene.arrived && scene.active && !talk.active);
  talk.release();
  assert.equal(x(0.5), 9);
  scene.release(1);
  assert.equal(x(), 9);
  assert.equal(x(0.5), 4.5);
  assert.equal(x(0.5), 0);
  scene.cut(shot(3)); // verbraucht
  assert.equal(x(), 0);
});

test("FA-E-37: Vergleich: Offen steht die Kamera genau auf der Standardansicht, danach wieder dort, wo sie war", () => {
  const { frame, view } = ROOMS[0]!, turnedAway: CameraGoal = { position: new Vector3(9, 9, 9), target: new Vector3(), fov: 50 }, goal = standardGoal(frame, view);
  const values = { compare: 0 }, desk = createDesk(() => turnedAway), camera = createCompareCamera({ host: { runtime: { state: { player: { x: 900, y: 900 } } } }, settings: { values }, stage: { active: { frame, view, world: {} } } } as never, desk);
  const run = (sec: number) => { camera.update(); return desk.update(sec); };
  assert.ok(run(1).position.equals(turnedAway.position));
  values.compare = 0.5;
  assert.ok(run(0).position.distanceTo(turnedAway.position) < 1e-9, "kein Sprung beim Öffnen");
  assert.ok(run(1).position.distanceTo(goal.position) < 1e-9);
  assert.equal(desk.still, true, "die Zeichnung passt nur auf eine ruhige Kamera");
  values.compare = 0;
  assert.ok(run(0).position.distanceTo(goal.position) < 1e-9, "kein Sprung beim Schließen");
  assert.ok(run(1).position.equals(turnedAway.position));
  // Nach einer Türfahrt sind alle Plätze verbraucht, der nächste Vergleich nimmt einen neuen.
  values.compare = 0.5; run(1); desk.reset(); camera.reset();
  assert.ok(run(1).position.distanceTo(goal.position) < 1e-9);
});

test("FA-E-37: Vergleich: aus dem Gemälde schneidet die Kamera hin und zurück, sonst glitte sie durch die Wand", () => {
  const world = worlds.get("galerie")!, frame = createRoomFrame(world.frame), view = standardView(world), at = [860, -1040] as const, home = goalAt(frame, world, [...at]), goal = standardGoal(frame, view);
  const values = { compare: 0.5 }, desk = createDesk(() => home), camera = createCompareCamera({ host: { runtime: { state: { player: { x: at[0], y: at[1] } } } }, settings: { values }, stage: { active: { frame, view, world } } } as never, desk);
  camera.update();
  assert.ok(desk.update(0).position.distanceTo(goal.position) < 1e-9);
  values.compare = 0;
  camera.update();
  assert.ok(desk.update(0).position.distanceTo(home.position) < 1e-9);
});
