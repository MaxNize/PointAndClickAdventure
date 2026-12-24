import assert from "node:assert/strict";
import { test } from "node:test";
import { Group } from "three/webgpu";
import { MAX_GLOWS } from "../../render/captureGlow.ts";
import { worlds } from "../../world/testWorld.ts";
import { createFlames } from "./flames.ts";

/** Ein Raum, in dem jeder Knoten am selben, verschobenen Ort liegt */
function flamesOf(room: string, isOn: (name: string) => boolean) {
  const world = worlds.get(room)!, at = new Group(), group = new Group();
  group.position.set(10, 0, 5); at.position.set(1, 2, 3); group.add(at);
  return createFlames({ world, node: () => at, drives: { isOn: (_: unknown, name: string) => isOn(name) } as unknown as Parameters<typeof createFlames>[0]["drives"] });
}

test("FA-E-34: Spiegelung: Nur was brennt, steht in der Aufnahme, in Weltachsen und über dem Docht", () => {
  const lit = new Set(["kerze-1"]), burning = flamesOf("foyer", (name) => lit.has(name));
  const [glow, ...rest] = burning();
  assert.equal(rest.length, 0);
  assert.deepEqual([glow!.at.x, glow!.at.z], [11, 8]);
  assert.ok(glow!.at.y > 2 && glow!.at.y < 2.2);
  lit.clear();
  assert.deepEqual(burning(), []);
});

test("FA-E-34: Spiegelung: In keinem Raum brennen mehr Flammen, als eine Aufnahme fasst", () => {
  const most = Math.max(...[...worlds.keys()].map((room) => flamesOf(room, () => true)().length));
  assert.ok(most >= 5 && most <= MAX_GLOWS, `${most} Flammen, Platz ist für ${MAX_GLOWS}`);
});
