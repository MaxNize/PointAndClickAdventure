// Kleine Dinge am Abendplatz: getrennte Teile auf kleiner Fläche, sie liegen auf, und der obere Handschuh steckt nicht im unteren.
import assert from "node:assert/strict";
import test from "node:test";
import { type InstancedMesh, type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { solidOf } from "../platz-ring/daylight.ts";
import { gloves } from "./gloves.ts";
import asset, { STALK } from "./index.ts";

const root = await asset.build(createKit(asset.id).kit) as Object3D;
root.updateMatrixWorld(true);
const meshes = (o: Object3D): Mesh[] => { const out: Mesh[] = []; o.traverse((m) => { if ((m as Mesh).isMesh) out.push(m as Mesh); }); return out; };
const points = (o: Object3D): Vector3[] => meshes(o).flatMap((m) => { const p = m.geometry.attributes.position!; return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p as never, i).applyMatrix4(m.matrixWorld)); });
const PARTS = ["part:rest-1", "part:rest-2", "part:rest-3", "part:rest-4"] as const;

test("FA-E-32: Die Reste sind vier getrennte Teile aus einfachen Netzen auf höchstens 0,5 × 0,4 m und bleiben im Budget", () => {
  assert.deepEqual(root.children.map((o) => o.name), [...PARTS]);
  const all = meshes(root), triangles = all.reduce((n, m) => n + m.geometry.index!.count / 3, 0);
  assert.ok(all.every((m) => !(m as InstancedMesh).isInstancedMesh), "InstancedMesh löst sich nicht auf");
  const book = meshes(root.getObjectByName("part:rest-4")!).reduce((n, m) => n + m.geometry.index!.count / 3, 0);
  assert.ok(triangles - book <= 8000 && book <= 3000, `${triangles - book} und ${book} Dreiecke`);
  for (const p of points(root)) assert.ok(Math.abs(p.x) <= 0.26 && Math.abs(p.z) <= 0.2, `Punkt bei ${p.x.toFixed(3)}/${p.z.toFixed(3)}`);
});
test("FA-E-32: Handschuhe, Brief, Halm und Notizbuch liegen auf dem Boden auf, nichts steckt tiefer als 2 mm darin", () => {
  for (const name of PARTS) {
    const low = Math.min(...points(root.getObjectByName(name)!).map((p) => p.y));
    assert.ok(low > -0.002 && low < 0.003, `${name}: ${(low * 1000).toFixed(1)} mm`);
  }
  const stalk = points(root.getObjectByName("part:rest-3")!), top = Math.max(...stalk.map((p) => p.y)), foot = stalk.filter((p) => p.y < 0.004);
  assert.ok(Math.abs(top - 0.18) < 0.005, `Halm ${top.toFixed(3)} m`);
  assert.ok(foot.length > 0 && foot.every((p) => Math.hypot(p.x - STALK[0], p.z - STALK[2]) < 0.01), "Fuß des Halms");
});
test("FA-E-32: Der obere Handschuh liegt auf dem unteren und steckt nirgends in ihm", () => {
  const { under, over } = gloves(createKit(asset.id).kit), below = solidOf(under.wool, under.rib);
  let crossed = 0;
  for (const g of [over.wool, over.rib]) { const p = g.attributes.position!; for (let i = 0; i < p.count; i++) { assert.ok(!below.hit(p.getX(i), p.getY(i), p.getZ(i), 0, 1, 0, 1), `Punkt ${i} liegt unter dem unteren Handschuh`); if (below.hit(p.getX(i), p.getY(i), p.getZ(i), 0, -1, 0, 1)) crossed++; } }
  assert.ok(crossed > 50, "Sie liegen nebeneinander, nicht aufeinander");
});
test("FA-E-32: Das Notizbuch liegt neben allem anderen, zu jedem Teil bleiben mindestens 5 mm", () => {
  const book = points(root.getObjectByName("part:rest-4")!);
  for (const name of PARTS.slice(0, 3)) {
    // Beim Halm zählt nur der Fuß: Seine Blätter dürfen über dem Buch hängen.
    let near = Infinity;
    for (const p of points(root.getObjectByName(name)!)) if (p.y < 0.04) for (const q of book) near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z));
    assert.ok(near > 0.005, `${name}: ${(near * 1000).toFixed(1)} mm`);
  }
});
