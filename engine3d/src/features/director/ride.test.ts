// Türfahrt aus einer gedrehten Ansicht, ohne Browser: der Anfang, in dem die Kamera auf die Standardansicht zurückkehrt,
// für jede Tür und alle Ecken des Drehbereichs. Die Fahrt danach prüft transitPath.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils, Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { doorBetween } from "../../world/doors.ts";
import { insideBox, PLAN, planBox } from "../../world/planWorld.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { standardView } from "../../world/standardView.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { builtGrips } from "../../world/testMeshes.ts";
import { HOME_SEC, homeward, planTransit } from "../../world/transitPath.ts";
import { arrivalGoal, standardGoal, type CameraGoal } from "../../world/viewCamera.ts";
import { inWall, LIMITS, turned } from "./follow.ts";

/** Grad und Meter je Sekunde, Meter, Höhe über der niemand mehr steht */
const MAX_TURN = 150, MAX_SPEED = 16, NEAR_FIGURE = 0.6, TALLEST = 2.1;
const STEP = 1 / 120;
const grips = new Map(await Promise.all([...worlds.values()].map(async (room) => [room.id, await builtGrips(room)] as const)));
const def = (id: string) => content.rooms.get(id)!.def;
const look = ({ position, target }: CameraGoal) => target.clone().sub(position).normalize();
const people = (id: string) => (def(id).characters ?? []).map((c) => createRoomFrame(worlds.get(id)!.frame).toWorld([c.x, c.y]));

for (const room of worlds.values()) for (const hotspot of Object.keys(room.doors)) {
  const { exit, walkTo } = def(room.id).hotspots![hotspot]!, to = exit!.room, spawn = def(to).spawns[exit!.spawn]!, start: Point = [walkTo.x, walkTo.y], end: Point = [spawn.x, spawn.y];
  test(`FA-E-37: ${room.id} → ${to}: aus jeder gedrehten Ansicht kehrt die Kamera ruhig zurück und streift nichts`, (t) => {
    const next = worlds.get(to)!, [a, b] = [createRoomFrame(room.frame), createRoomFrame(next.frame)], door = doorBetween(worlds, room.id, to)!, view = standardView(room), body = a.toWorld(start);
    const viewFrom = standardGoal(a, view, start), viewTo = arrivalGoal(b, standardView(next), next, end), figures = people(room.id);
    const plan = planTransit({ door, from: room.id, viewFrom, viewTo, hall: door.back === room.id ? a : b, approach: [body], floor: { walkable: def(to).walkable, frame: b }, end: b.toWorld(end), figures: [...figures, ...people(to)], posts: [room.id, to].flatMap((id) => grips.get(id)!) });
    let turning = 0, fastest = 0;
    for (const yaw of [-LIMITS.yaw, 0, LIMITS.yaw]) for (const pitch of [LIMITS.down, 0, LIMITS.up]) for (const zoom of [LIMITS.near, 0.75, 1, LIMITS.far]) {
      const loose = turned(viewFrom, { yaw, pitch, zoom }, body.clone().setY(body.y + 1.15)), at = (sec: number) => homeward(loose, plan.camera(sec), sec), corner = `${yaw}°/${pitch}°, Abstand ${zoom}`;
      assert.ok(at(0).position.distanceTo(loose.position) < 1e-9 && at(0).target.distanceTo(loose.target) < 1e-9, `Sprung am Anfang: ${corner}`);
      assert.ok(at(HOME_SEC).position.distanceTo(plan.camera(HOME_SEC).position) < 1e-9, `nicht zurück: ${corner}`);
      for (let sec = STEP, last = at(0); sec < HOME_SEC + 0.3; sec += STEP) {
        const now = at(sec), p = now.position, [x, y] = a.toPlan(p), where = `${corner} bei ${sec.toFixed(2)} s: Kamera ${x.toFixed(0)}/${y.toFixed(0)}, ${p.y.toFixed(2)} m`;
        turning = Math.max(turning, (look(now).angleTo(look(last)) * MathUtils.RAD2DEG) / STEP);
        fastest = Math.max(fastest, p.distanceTo(last.position) / STEP);
        last = now;
        assert.ok(!inWall(a, view, p), `in der Wand: ${where}`);
        for (const [what, box] of Object.entries(PLAN[room.id]!.objekte)) assert.ok(!insideBox(planBox(box), [x, y, p.y * 100], 15), `in „${what}“: ${where}`);
        for (const f of [plan.walker(sec).position, ...figures]) assert.ok(p.y > f.y + TALLEST || Math.hypot(f.x - p.x, f.z - p.z) > NEAR_FIGURE, `an einer Figur: ${where}`);
      }
    }
    t.diagnostic(`höchstens ${turning.toFixed(0)}° und ${fastest.toFixed(1)} m je Sekunde`);
    assert.ok(turning < MAX_TURN, `Blick dreht mit ${turning.toFixed(0)}° je Sekunde`);
    assert.ok(fastest < MAX_SPEED, `Kamera fährt mit ${fastest.toFixed(1)} m je Sekunde`);
  });
}

test("FA-E-37: ohne gedrehte Ansicht ändert die Rückkehr nichts", () => {
  const goal = { position: new Vector3(1, 2, 3), target: new Vector3(), fov: 40 };
  assert.equal(homeward(undefined, goal, 0), goal);
});
