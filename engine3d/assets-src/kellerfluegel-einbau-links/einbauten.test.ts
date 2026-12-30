// Einbauten, Eimer, Kleines und Fackel im Kellerflügel: Lage nach dem grauen Entwurf, eigene Umrisse, vollständige Klickkörper, kein Leuchten.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, Mesh, type MeshBasicMaterial, type Object3D, Vector3 } from "three";
import eimer from "../kellerfluegel-eimer/index.ts";
import rechts from "../kellerfluegel-einbau-rechts/index.ts";
import fackel from "../kellerfluegel-fackel/index.ts";
import kleines from "../kellerfluegel-kleines/index.ts";
import { buildBvh } from "../kit/bvh.ts";
import { createKit } from "../kit/index.ts";
import links from "./index.ts";

const build = async (asset: typeof links): Promise<Object3D> => { const model = await asset.build(createKit(asset.id).kit); model.updateMatrixWorld(true); return model; };
const left = await build(links), right = await build(rechts), pails = await build(eimer), small = await build(kleines), torch = await build(fackel);
const node = (model: Object3D, name: string): Object3D => { const found = model.getObjectByName(name); assert.ok(found, `${name} fehlt`); return found; };
const meshes = (model: Object3D): Mesh[] => { const out: Mesh[] = []; model.traverse((o) => { if (o instanceof Mesh && !o.name.startsWith("hotspot:")) out.push(o); }); return out; };
const materials = (model: Object3D): string[] => meshes(model).map((m) => (m.material as MeshBasicMaterial).name.replace("mat:", ""));
/** Schmutzränder am Boden zählen nicht zum Körper */
const boxOf = (model: Object3D): Box3 => meshes(model).filter((m) => new Box3().setFromObject(m).max.y > 0.02).reduce((box, m) => box.union(new Box3().setFromObject(m)), new Box3());
const PARTS = [...[1, 2, 3, 4].map((n) => ({ name: `part:einbau-l${n}`, part: node(left, `part:einbau-l${n}`), x: [-0.05, 0.86] as const })), ...[1, 2, 3, 4].map((n) => ({ name: `part:einbau-r${n}`, part: node(right, `part:einbau-r${n}`), x: [8.14, 9.06] as const }))];

test("FA-E-32: Einbauten bleiben in ihrem Streifen, frei von Wegen und Seitenbögen", () => {
  for (const { name, part, x } of PARTS) {
    const { min, max } = boxOf(part);
    assert.ok(min.x >= x[0] && max.x <= x[1], `${name}: x ${min.x.toFixed(2)} bis ${max.x.toFixed(2)}`);
    assert.ok(min.z >= 1.95 && max.z <= 3.4, `${name}: z ${min.z.toFixed(2)} bis ${max.z.toFixed(2)}`);
    assert.ok(max.y > 0.8 && max.y < 2.65, `${name}: ${max.y.toFixed(2)} m hoch`);
  }
});

/** Von vorn gesehen: Welche Felder von 4 cm deckt der Einbau? An der rechten Wand gespiegelt. */
function outline(part: Object3D, mirrored: boolean): boolean[] {
  const points: number[] = [], v = new Vector3();
  for (const { geometry, matrixWorld } of meshes(part)) for (const i of geometry.index!.array) points.push(...v.fromBufferAttribute(geometry.attributes.position!, i).applyMatrix4(matrixWorld));
  const tree = buildBvh(Float64Array.from(points)), out: boolean[] = [];
  for (let y = 0.06; y < 2.6; y += 0.04) for (let u = 0.03; u < 0.86; u += 0.04) out.push(tree.hit(mirrored ? 9 - u : u, y, 5, 1e-9, 1e-9, -1, 4));
  return out;
}
test("FA-E-37: Die vier Einbauten einer Wand haben von vorn verschiedene Umrisse", () => {
  const seen = PARTS.map(({ name, part }) => ({ name, cells: outline(part, name.includes("-r")) }));
  for (const [i, a] of seen.entries()) for (const b of seen.slice(i + 1).filter((other) => other.name[12] === a.name[12])) {
    const both = a.cells.filter((v, k) => v && b.cells[k]).length, any = a.cells.filter((v, k) => v || b.cells[k]).length;
    assert.ok(both / any < 0.6, `${a.name} und ${b.name} decken sich zu ${Math.round((100 * both) / any)} %`);
  }
});

test("FA-E-32: Drei Eimer stehen einzeln schaltbar an ihren Plätzen", () => {
  for (const [id, x, z] of [["seite", 0.45, 1.65], ["vorn", 8.45, 1.5], ["nah", 4.3, 5.45]] as const) {
    const part = node(pails, `part:eimer-${id}`), box = boxOf(part), middle = box.getCenter(new Vector3());
    assert.ok(Math.hypot(middle.x - x, middle.z - z) < 0.04, `${id} steht bei ${middle.x.toFixed(2)}/${middle.z.toFixed(2)}`);
    assert.ok(box.min.y > -0.005 && box.max.y < 0.4, `${id}: ${box.min.y.toFixed(3)} bis ${box.max.y.toFixed(3)}`);
    assert.ok(new Box3().setFromObject(node(part, `hotspot:hotspot-eimer-${id}`)).containsBox(new Box3(box.min.clone().setY(0.01), box.max)), `${id}: Klickkörper zu klein`);
  }
});

test("FA-E-32: Rille, Boden und Mondlicht sind klickbar, das Mondlicht ohne eigenes Modell", () => {
  for (const id of ["wand", "boden"]) node(small, `hotspot:hotspot-${id}`);
  const moon = node(small, "part:keller-nische");
  node(moon, "hotspot:hotspot-mondlicht");
  assert.equal(meshes(moon).length, 0);
});

test("FA-E-34: An der Fackel im Keller leuchtet nur die Flamme, ein eigenes Teil, und kein Einbau leuchtet", () => {
  const bright = (model: Object3D) => materials(model).filter((name) => name.startsWith("leuchten-"));
  assert.deepEqual(bright(node(torch, "part:k3-fackel-keller")), []);
  assert.equal(bright(node(torch, "part:k3-fackel-flamme")).length, bright(torch).length);
  assert.ok(bright(torch).length > 0);
  for (const model of [left, right, pails, small]) assert.deepEqual(bright(model), []);
});
