// Der Durchgang im Gemälde gegen das gebaute Netz: Wo Lio gehen darf, ist kein Rahmen im Weg, und seine Füße stecken nicht tief
// in den Tritten.
import assert from "node:assert/strict";
import test from "node:test";
import { Raycaster, Vector3, type Mesh } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { createRoomFrame } from "./roomFrame.ts";
import { floorHeight } from "./roomShape.ts";
import { put, readBuilt, solids, trianglesOf } from "./testMeshes.ts";
import { content, worlds } from "./testWorld.ts";

const room = worlds.get("galerie")!, frame = createRoomFrame(room.frame), { walkable } = content.rooms.get("galerie")!.def;
const painting = put(await readBuilt("gemaelde"), room, "gemaelde"), wood = solids(trianglesOf(painting, "gemaelde"));
/** Halbe Schulterbreite von Lio (m) */
const BODY = 0.2;

test("FA-E-31: gemaelde: am Rand der begehbaren Fläche streift Lio nirgends Holz", () => {
  const { outer } = walkable;
  let worst = { gap: Infinity, at: "" };
  outer.forEach(([x0, y0], i) => {
    const [x1, y1] = outer[(i + 1) % outer.length]!, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6);
    for (let k = 0; k <= n; k++) {
      const p: Point = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n];
      if (p[1] > 160 || p[1] < -120) continue;
      for (let h = 0.3; h < 1.8; h += 0.1) { const gap = wood.nearest(frame.toWorld(p, floorHeight(room.frame.floor, p) + h)).distance; if (gap < worst.gap) worst = { gap, at: `${p.map(Math.round).join("/")} in ${h.toFixed(1)} m` }; }
    }
  });
  assert.ok(worst.gap >= BODY - 0.005, `${(worst.gap * 100).toFixed(1)} cm bei ${worst.at}`);
});

test("FA-E-31: gemaelde: Lios Füße stecken höchstens 7 cm in den Tritten und schweben nicht höher", () => {
  const ray = new Raycaster(), down = new Vector3(0, -1, 0), meshes: Mesh[] = [];
  painting.traverse((o) => { if ((o as Mesh).isMesh && !o.name.startsWith("hotspot")) meshes.push(o as Mesh); });
  for (let y = 78; y >= 2; y -= 4) {
    const p: Point = [840, y], floor = floorHeight(room.frame.floor, p);
    ray.set(frame.toWorld(p, 1), down);
    const hit = ray.intersectObjects(meshes, false)[0], step = hit ? 1 - hit.distance : 0;
    assert.ok(Math.abs(step - floor) < 0.07, `bei y ${y}: Tritt ${step.toFixed(3)} m, Füße ${floor.toFixed(3)} m`);
  }
});
