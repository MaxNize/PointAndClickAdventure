// Greifen: Erst fasst die Hand zu, dann erst bewegt sich der Gegenstand, und am Ende ist er wirklich weg.
import assert from "node:assert/strict";
import test from "node:test";
import { Group, Mesh, Object3D } from "three/webgpu";
import type { WorldContext } from "../../world/context.ts";
import { carry, createGrab, GONE, HELD, POCKET, TOUCH } from "./grab.ts";

function scene() {
  const player = new Group(), palm = new Object3D(), other = new Object3D(), item = new Group(), room = { id: "werkstatt" };
  other.name = "anchor:griff-r"; // hält schon etwas, hier den Kolben
  palm.name = "anchor:griff-l";
  palm.userData.grip = true;
  palm.position.set(1, 1, 0);
  player.add(palm, other);
  const body = new Mesh();
  body.userData.target = "oelkanne";
  item.add(body);
  item.position.set(2, 0, 0);
  let start = (_: { target: string; verb: string }) => {};
  const actors: Record<string, { root: Object3D }> = { player: { root: player }, "gegenstand-oelkanne": { root: item } };
  const grab = createGrab({ events: { on: (_: string, run: typeof start) => { start = run; return () => {}; } }, actor: (key: string) => actors[key], stage: { active: room } } as unknown as WorldContext);
  return { item, body, palm, room, grab, take: () => start({ target: "oelkanne", verb: "take" }) };
}

test("FA-E-37: Greifen: Der Gegenstand liegt, bis die Hand da ist, und verschwindet in ihr", () => {
  assert.deepEqual([carry(TOUCH).hand, carry(HELD).hand, carry(POCKET).size], [0, 1, 1]);
  const { item, body, palm, grab, take } = scene(), mask = body.layers.mask;
  item.visible = false; // der Kern hat ihn schon
  take();
  grab.update(TOUCH - 0.01);
  assert.ok(item.visible && item.position.x === 2 && body.layers.mask === 0, "bleibt liegen, für Klicks weg");
  grab.update(HELD - TOUCH + 0.02);
  palm.position.set(0.5, 1.2, 0);
  grab.update(0.01);
  assert.deepEqual(item.position.toArray(), [0.5, 1.2, 0], "geht mit der Hand");
  grab.update(GONE - HELD);
  assert.ok(!item.visible && body.layers.mask === mask && item.position.x === 2 && item.scale.x === 1, "weg, Platz und Klickkörper wie vorher");
});

test("FA-E-37: Greifen: Sagt Lio nur etwas dazu, rührt sich nichts, und eine Türfahrt bricht ab", () => {
  const { item, room, grab, take } = scene();
  take();
  grab.update(HELD);
  assert.ok(item.visible && item.position.x === 2);
  item.visible = false;
  take();
  grab.update(0.1);
  room.id = "foyer";
  grab.update(0.1);
  assert.equal(item.visible, false);
});
