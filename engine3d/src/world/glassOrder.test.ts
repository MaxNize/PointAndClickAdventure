import assert from "node:assert/strict";
import test from "node:test";
import { Group, LatheGeometry, Mesh, MeshBasicMaterial, Vector2, Vector3 } from "three";
import { orderGlass } from "./glassOrder.ts";
import { readBuilt } from "./testMeshes.ts";

/** Becher mit Wand und Boden: außen hinauf, innen hinunter */
const cup = () => new LatheGeometry([[0, 0], [0.1, 0], [0.1, 0.3], [0.09, 0.3], [0.09, 0.02], [0, 0.02]].map(([x, y]) => new Vector2(x, y)), 12);
/** Je Dreieck: liegt es auf der Innenseite? */
function sides({ geometry: { index, attributes: { position } } }: Mesh): boolean[] {
  const list: boolean[] = [];
  for (let i = 0; i < index!.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position!, index!.getX(i + k))) as [Vector3, Vector3, Vector3], at = a.clone().add(b).add(c).divideScalar(3);
    // An der Achse hat jedes zweite Dreieck keine Fläche.
    if (b.sub(a).cross(c.sub(a)).length() > 1e-9) list.push(Math.hypot(at.x, at.z) < 0.092 && at.y > 0.01 && at.y < 0.29);
  }
  return list;
}
/** Dreiecke mit Fläche, ohne die beiden Böden */
function walls({ geometry: { index, attributes: { position } } }: Mesh): string[] {
  const list: string[] = [];
  for (let i = 0; i < index!.count; i += 3) {
    const ids = [0, 1, 2].map((k) => index!.getX(i + k)), [a, b, c] = ids.map((v) => new Vector3().fromBufferAttribute(position!, v)) as [Vector3, Vector3, Vector3];
    const flat = Math.max(a.y, b.y, c.y) < 0.021;
    if (b.sub(a).cross(c.sub(a)).length() > 1e-9) list.push(`${flat ? "Boden" : ids.join()}`);
  }
  return list.sort();
}

test("FA-G-01: leeres Glas: Die Innenseite zeichnet zuerst, nur der Boden fehlt, anderes bleibt unberührt", () => {
  const named = (name: string) => { const m = new Mesh(cup(), new MeshBasicMaterial()); m.material.name = name; return m; };
  const glass = named("mat:glas"), brass = named("mat:messing"), before = walls(glass), untouched = [...brass.geometry.index!.array];
  assert.ok(sides(glass).lastIndexOf(true) > sides(glass).indexOf(false), "gedreht liegen beide Seiten reihum");
  const root = new Group().add(glass, brass);
  orderGlass(root);
  const now = sides(glass);
  assert.ok(now.lastIndexOf(true) < now.indexOf(false));
  assert.ok(before.includes("Boden"));
  assert.deepEqual(walls(glass), before.filter((t) => t !== "Boden"));
  assert.deepEqual([...brass.geometry.index!.array], untouched);
});

for (const id of ["klaerwasser", "bindeleim"]) test(`FA-G-01: leeres Glas: ${id} hat ein Glas, das so geordnet wird`, async () => {
  const root = await readBuilt(id), before = new Map<Mesh, string>();
  root.traverse((o) => { if ((o as Mesh).isMesh) before.set(o as Mesh, (o as Mesh).geometry.index!.array.join()); });
  orderGlass(root);
  const moved = [...before].filter(([mesh, was]) => mesh.geometry.index!.array.join() !== was).map(([mesh]) => (mesh.material as MeshBasicMaterial).name);
  assert.deepEqual(moved, ["mat:glas"]);
});
