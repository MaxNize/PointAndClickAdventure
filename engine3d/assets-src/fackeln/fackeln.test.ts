// Fackeln: Sie hängen an der runden Wand, die Flamme sitzt im Korb, und nichts ragt über die freie Wand neben dem Tor hinaus.
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Mesh, type Object3D, Vector3 } from "three";
import { MIDDLE, RADIUS } from "../foyer-huelle/plan.ts";
import { createKit } from "../kit/index.ts";
import { OUTER } from "../tor/plan.ts";
import torches from "./index.ts";

const root = torches.build(createKit(torches.id).kit) as Object3D;
root.updateMatrixWorld(true);
const from = (p: Vector3) => Math.hypot(p.x - MIDDLE[0], p.z - MIDDLE[1]);

test("FA-E-32: beide Fackeln berühren die Wand und stecken höchstens 1 cm darin, frei neben dem Torrahmen", () => {
  const p = new Vector3(), far = [0, 0];
  root.traverse((o) => {
    const a = (o as Mesh).geometry?.attributes.position;
    for (let i = 0; a && i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
      const side = p.x > MIDDLE[0] ? 1 : 0;
      far[side] = Math.max(far[side], from(p));
      assert.ok(Math.abs(p.x - MIDDLE[0]) > OUTER.half + 0.2, "ragt in den Torrahmen");
    }
  });
  for (const r of far) assert.ok(r > RADIUS && r < RADIUS + 0.01, `Abstand zur Achse ${r.toFixed(3)}`);
});
test("FA-E-32: die Flamme beginnt in der Glut", () => {
  for (const side of ["links", "rechts"]) {
    const find = (name: string) => { let hit: Object3D | undefined; root.traverse((o) => { if (o.name === name || o.userData.name === name) hit = o; }); return hit!; };
    const flame = find(`emit:flamme-${side}`).getWorldPosition(new Vector3()), top = new Vector3(0, -1, 0), q = new Vector3();
    find(`part:glut-${side}`).traverse((o) => { const a = (o as Mesh).geometry?.attributes.position; for (let i = 0; a && i < a.count; i++) { q.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); if (q.y > top.y) top.copy(q); } });
    assert.ok(top.y > flame.y && top.y - flame.y < 0.04 && top.distanceTo(flame) < 0.06, `Glut bis ${top.y.toFixed(3)}, Flamme ab ${flame.y.toFixed(3)}`);
  }
});
