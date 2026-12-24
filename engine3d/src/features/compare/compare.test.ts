import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import type { Room3D } from "../../world/schema.ts";
import { standardView } from "../../world/standardView.ts";
import { standardGoal } from "../../world/viewCamera.ts";
import { clampShare, drawnPoint, drawnRoom, paintedSpot } from "./plan.ts";

const json = (file: string) => JSON.parse(fs.readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8"));
const ROOMS = ["foyer", "galerie", "werkstatt", "buehne", "maschinenraum"];

for (const id of ROOMS) {
  const now = json(`content3d/rooms/${id}/room.json`) as Room, original = json(`../demo/rooms/${id}/room.json`) as Room;

  test(`FA-E-37: Vergleich ${id}: Zeichnung mit der Geometrie des Originals und den Bedingungen des Spiels`, () => {
    const room = drawnRoom(now, original);
    assert.deepEqual(room.depth, original.depth);
    assert.deepEqual(room.layers, original.layers);
    assert.deepEqual(room.parts, now.parts);
    assert.deepEqual(room.items?.map((i) => [i.item, i.x, i.y]), original.items?.map((i) => [i.item, i.x, i.y]));
    assert.deepEqual(room.items?.map((i) => i.visibleIf), now.items?.map((i) => i.visibleIf));
  });

  test(`FA-E-37: Vergleich ${id}: Blickpunkt liegt in der Bildmitte, rechts im Raum ist rechts in der Zeichnung`, () => {
    const world = json(`world3d/${id}/base.json`) as Room3D, goal = standardGoal(createRoomFrame(world.frame), standardView(world));
    const [x, y] = drawnPoint(goal, goal.target);
    assert.ok(Math.hypot(x - 960, y - 540) < 0.01);
    const frame = createRoomFrame(world.frame), [mx, my] = frame.toPlan(goal.target);
    assert.ok(drawnPoint(goal, frame.toWorld([mx + 200, my], 1))[0] > 1000);
    assert.ok(drawnPoint(goal, frame.toWorld([mx, my], 0))[1] > 540);
  });
}

test("FA-E-37: Vergleich: Schieber schließt sich nicht selbst", () => {
  assert.equal(clampShare(-1), 0.02);
  assert.equal(clampShare(2), 0.98);
  assert.equal(clampShare(0.4), 0.4);
});

test("FA-E-37: Vergleich galerie: im Gemälde steht Lio auf dem gezeichneten Weg, je weiter hinten, desto höher und kleiner", () => {
  let before = { y: Infinity, size: Infinity };
  for (const z of [-0.1, -1.7, -5.2, -10.2, -12]) for (const x of [3.9, 5.7]) {
    const { at: [px, py], perMeter } = paintedSpot(x, z), size = 1.75 * perMeter, road = ((py - 392) / 114) * 60;
    assert.ok(py <= 506 && py > 392 && py - size > 314, `z ${z}: Füße ${py.toFixed(0)}, ${size.toFixed(0)} hoch`);
    assert.ok(px - 960 > road * 0.4 && px - 960 < road, `z ${z}: neben dem Weg oder im ersten Wanderer`);
    assert.ok(py <= before.y && size <= before.size);
    if (x === 5.7) before = { y: py, size };
  }
});
