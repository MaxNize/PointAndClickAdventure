import assert from "node:assert/strict";
import test from "node:test";
import type { Scene, TextureNode } from "three/webgpu";
import type { FloorSource } from "./floorMirror.ts";
import { createSources } from "./sources.ts";

test("FA-E-33: Die Bildkette fragt je Bild neu, was gilt, und die Teilchen verdecken sich an der Tiefe, die dann steht", () => {
  let depth = "erste" as unknown as TextureNode;
  const { set, ask } = createSources(undefined, () => depth), scene = {} as Scene, floor = { height: 0 } as FloorSource;
  assert.deepEqual([ask.shafts(), ask.contact(), ask.floor(), ask.floorEffects()], [undefined, undefined, undefined, undefined]);
  set.setFloor(floor);
  set.setFloorEffects(() => ({ scene, busy: true }));
  depth = "zweite" as unknown as TextureNode;
  assert.equal(ask.floor(), floor);
  assert.deepEqual(ask.floorEffects(), { scene, busy: true, depth: "zweite" });
  assert.equal(ask.blending(), false);
  set.followLight(true); assert.equal(ask.blending(), true);
  set.followLight(false); assert.equal(ask.blending(), false);
  set.setFloorEffects(undefined);
  assert.equal(ask.floorEffects(), undefined);
});
