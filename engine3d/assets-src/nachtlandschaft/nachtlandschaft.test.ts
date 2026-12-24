// Nacht hinter dem Tor: Was die Halle durch die Öffnung sieht, ist gebaut, und nichts steht den Torflügeln im Weg.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DoubleSide, Mesh, type MeshBasicMaterial, type Object3D, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { LEAF } from "../tor/plan.ts";
import night from "./index.ts";
import { MOON } from "./plan.ts";

const FAR = 60, root = night.build(createKit(night.id).kit) as Object3D, meshes: Mesh[] = [];
root.updateMatrixWorld(true);
root.traverse((o) => { if (o instanceof Mesh) { meshes.push(o); (o.material as MeshBasicMaterial).side = DoubleSide; } });
const look = (from: Vector3, to: Vector3) => new Raycaster(from, to.clone().sub(from).normalize(), 0.01, 200).intersectObjects(meshes, false)[0];

test("FA-E-32: aus jeder Kamera endet jeder Blick durch das Tor an der Nacht, vor der Fernebene", () => {
  for (const eye of [[6, 2.2, 13.5], [3.5, 2.2, 13.5], [8.5, 2.2, 13.5], [6, 1.7, 3], [4.9, 1.7, 0.6], [7.1, 1.2, 0.6], [6, 1.6, -0.3]]) for (let u = -1.15; u <= 1.16; u += 0.23) for (let v = 0.06; v < 2.8; v += 0.21) {
    const from = new Vector3(...eye), at = new Vector3(6 + u, v, -0.47), hit = look(from, at);
    assert.ok(hit, `Loch bei Auge ${eye}, Öffnung ${u.toFixed(2)}, ${v.toFixed(2)}`);
    assert.ok(hit.point.z > -42 && from.z - hit.point.z < FAR - 4, `zu weit weg: ${hit.point.z}`);
  }
});
test("FA-E-32: die Flügel schwingen frei: nichts über der Schwelle im Kreis um die Angeln", () => {
  const p = new Vector3();
  for (const m of meshes) for (let i = 0, a = m.geometry.attributes.position; i < a.count; i++) {
    p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld);
    if (p.y > LEAF.bottom - 0.02 && p.y < 3) for (const s of [-1, 1]) assert.ok(Math.hypot(p.x - 6 - s * LEAF.half, p.z - LEAF.back) > LEAF.half + 0.05, `Punkt ${p.toArray().map((v) => v.toFixed(2))} steht im Weg`);
  }
});
test("FA-E-32: Mond steht aus der Standardkamera frei in der Öffnung", () => {
  const hit = look(new Vector3(6, 2.2, 13.5), new Vector3(6 + MOON.at[0] - MOON.radius * 0.6, MOON.at[1] + MOON.radius * 0.3, MOON.at[2]));
  assert.ok(Math.abs(hit.point.z - MOON.at[2]) < 0.2);
});
