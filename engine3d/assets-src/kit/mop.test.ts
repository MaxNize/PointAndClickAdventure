import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3 } from "three";
import { createKit } from "./index.ts";
import { hanging, mopFringe } from "./mop.ts";

test("FA-E-33: Fransen des Mopps hängen frei von der Klemme und bleiben in ihrem Umkreis", () => {
  const { kit } = createKit("mopp"), fringe = mopFringe(kit, { lay: hanging(0.2, 0.09), count: 20 }), box = new Box3();
  for (const g of fringe) { g.computeBoundingBox(); box.union(g.boundingBox!); }
  assert.equal(fringe.length, 20);
  assert.ok(box.max.y < 0.01 && box.min.y < -0.17 && box.min.y > -0.215, `${box.min.y} ${box.max.y}`);
  assert.ok(Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z) < 0.1);
});
