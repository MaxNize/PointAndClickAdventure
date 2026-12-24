import assert from "node:assert/strict";
import test from "node:test";
import { Vector3, type Mesh, type Object3D } from "three";
import { createKit, type AssetDef } from "./index.ts";
import { FLOOR } from "./showcase.ts";
import kompass from "../vitrine-kompass/index.ts";
import lineal from "../vitrine-lineal/index.ts";
import stiefel from "../vitrine-stiefel/index.ts";

const points = (root: Object3D, want: (material: string) => boolean): Vector3[] => {
  const out: Vector3[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => { const m = o as Mesh; if (!m.isMesh || o.name.startsWith("hotspot:") || !want((m.material as { name: string }).name)) return; const p = m.geometry.attributes.position!; for (let i = 0; i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); });
  return out;
};

for (const def of [stiefel, kompass, lineal] as AssetDef[]) test(`FA-E-32: ${def.id}: Der Inhalt liegt ganz unter dem Glas`, async () => {
  const { kit } = createKit(def.id), root = await def.build(kit), glass = points(root, (m) => m === "mat:glas"), [w, h, d] = def.budget.size;
  // Deckel: höchste Punkte vorn und hinten, dazwischen gerade
  const lid = (z: number) => { const at = (s: number) => Math.max(...glass.filter((p) => p.z * s > d / 2 - 0.06).map((p) => p.y)); return at(-1) + ((z + d / 2) / d) * (at(1) - at(-1)); };
  // Alles außer der Haube selbst: Messing am Rand gehört zu ihr
  const inside = points(root, (m) => m !== "mat:glas").filter((p) => p.y > FLOOR + 0.004 && Math.abs(p.x) < w / 2 - 0.05 && Math.abs(p.z) < d / 2 - 0.05);
  assert.ok(inside.length > 200);
  for (const p of inside) assert.ok(p.y < lid(p.z) + 0.012, `${p.toArray().map((v) => v.toFixed(3)).join()} über dem Deckel ${lid(p.z).toFixed(3)}`);
  assert.ok(Math.max(...inside.map((p) => p.y)) > FLOOR + 0.15 && h < 1.1);
});

test("FA-E-32: Kompassnadel dreht in der Ebene des Zifferblatts, Ruhelage zeigt zur Rückwand", async () => {
  const { kit } = createKit("vitrine-kompass"), root = await kompass.build(kit);
  let needle: Object3D | undefined;
  root.traverse((o) => { if (o.name === "pivot:nadel") needle = o; });
  const tip = (deg: number) => { needle!.rotation.z = (deg * Math.PI) / 180; root.updateMatrixWorld(true); return new Vector3(0, 1, 0).transformDirection(needle!.matrixWorld); };
  assert.ok(tip(0).z < -0.75 && Math.abs(tip(0).x) < 1e-6);
  assert.ok(tip(90).x < -0.99, "90 Grad zeigt nach links, von oben gegen den Uhrzeigersinn");
  assert.ok(tip(180).z > 0.75);
});

/** Was die drei Vitrinen zusammen höchstens kosten dürfen. */
test("FA-E-32: Die drei Vitrinen bleiben zusammen bei 42.000 Dreiecken", () => assert.ok([stiefel, kompass, lineal].reduce((sum, def) => sum + def.budget.triangles, 0) <= 42000));

// Der Deckel spiegelt flach gesehen fast ganz. Die Leuchtleiste muss deshalb unter seinem Rand hindurch zu sehen sein: aus der
// Standardkamera durch die Vorderscheibe und aus dem Gemälde durch die Rückscheibe.
for (const [def, at] of [[stiefel, [6.175, 2.5]], [kompass, [3.825, 3.85]], [lineal, [5.05, 5.35]]] as const) test(`FA-E-32: ${def.id}: Die Leuchtleiste ist von vorn und aus dem Gemälde zu sehen`, async () => {
  const { kit } = createKit(def.id), root = await def.build(kit), depth = def.budget.size[2] / 2, bar = points(root, (m) => m.startsWith("mat:leuchten")), top = Math.max(...bar.map((p) => p.y)), z = bar[0].z, wood = points(root, (m) => m === "mat:holz-dunkel");
  for (const [eye, side] of [[new Vector3(4.8 - at[0], 2.2, 15.2 - at[1]), 1], [new Vector3(4.8 - at[0], 1.75, -3.4 - at[1]), -1]] as const) {
    const through = top + ((eye.y - top) * (side * depth - z)) / (eye.z - z), rim = Math.min(...wood.filter((p) => p.y > 0.8 && p.z * side > depth - 0.05).map((p) => p.y));
    assert.ok(through > FLOOR && through < rim, `Sichtlinie bei ${through.toFixed(3)} m, Deckelrand ab ${rim.toFixed(3)} m`);
  }
});
