// Nahaufnahme am Abendplatz: zwei getrennte Teile aus einfachen Netzen, nichts steckt ineinander, `part:nah-1` ist auch allein geschlossen.
import assert from "node:assert/strict";
import test from "node:test";
import { type InstancedMesh, type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { handAt, solid } from "./hand.ts";
import asset from "./index.ts";
import { hands } from "./pose.ts";
import { skinShape } from "./skin.ts";

const root = await asset.build(createKit(asset.id).kit) as Object3D, made = hands();
root.updateMatrixWorld(true);
const meshesOf = (name: string): Mesh[] => { const out: Mesh[] = []; root.getObjectByName(name)?.traverse((o) => { if ((o as Mesh).isMesh) out.push(o as Mesh); }); return out; };
const pointsOf = (name: string): Vector3[] => meshesOf(name).flatMap((m) => Array.from({ length: m.geometry.attributes.position!.count }, (_, i) => new Vector3().fromBufferAttribute(m.geometry.attributes.position!, i).applyMatrix4(m.matrixWorld)));
const outer = pointsOf("part:nah-1"), inner = pointsOf("part:nah-2");

test("FA-E-32: Die Nahaufnahme hat zwei getrennte Teile aus einfachen Netzen und bleibt im Budget", () => {
  const all: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh) all.push(o as Mesh); });
  assert.ok(meshesOf("part:nah-1").length > 0 && meshesOf("part:nah-2").length > 0, "ein Teil fehlt");
  assert.equal(all.length, 2 * meshesOf("part:nah-1").length + meshesOf("part:nah-2").length, "Netz außerhalb der beiden Teile");
  assert.ok(all.every((m) => !(m as InstancedMesh).isInstancedMesh), "InstancedMesh löst sich nicht auf");
  const triangles = all.reduce((n, m) => n + m.geometry.index!.count / 3, 0);
  assert.ok(triangles <= 52000, `${triangles} Dreiecke`);
});

test("FA-E-32: Keine Hand steckt in einer anderen", () => {
  const shapes = { middle: skinShape(made.middle), lower: skinShape(made.lower), upper: skinShape(made.upper) };
  const deep = (points: readonly Vector3[], shape: (x: number, y: number, z: number) => number) => Math.min(...points.map((p) => shape(p.x, p.y, p.z)));
  assert.ok(deep(inner, shapes.lower) > -0.0004, `unten ${(deep(inner, shapes.lower) * 1000).toFixed(2)} mm`);
  assert.ok(deep(inner, shapes.upper) > -0.0004, `oben ${(deep(inner, shapes.upper) * 1000).toFixed(2)} mm`);
  // Beide äußeren Hände sind ein Netz: Die Punkte der einen Form liegen nie in der anderen.
  for (const g of made.lower) for (const { a, b, ra, rb } of g.limbs) for (const [p, r] of [[a, ra], [b, rb]] as const) assert.ok(shapes.upper(p.x, p.y, p.z) > r - 0.0012, `${g.name} steckt in der oberen Hand`);
});

test("FA-E-32: part:nah-1 ist auch allein geschlossen: Daumen und Finger beider Hände treffen sich um den leeren Raum", () => {
  const upper = solid(made.upper.filter((g) => g.name !== "palm")), all = solid(made.upper), near = (name: string, other: (p: Vector3) => number) => Math.min(...made.lower.find((g) => g.name === name)!.limbs.map((l) => other(l.b) - l.rb));
  assert.ok(near("thumb", all) < 0.012, `Daumen ${(near("thumb", all) * 1000).toFixed(1)} mm`);
  assert.ok(near("index", upper) < 0.016, `Finger ${(near("index", upper) * 1000).toFixed(1)} mm`);
  assert.ok(near("pinky", all) < 0.03, `außen ${(near("pinky", all) * 1000).toFixed(1)} mm`);
  // Der Raum dazwischen ist leer, und keine Fläche endet dort offen.
  const hollow = new Vector3(0.012, 0, 0.008);
  assert.ok(Math.min(...outer.map((p) => p.distanceTo(hollow))) > 0.006, "Im leeren Raum steht etwas");
});

test("FA-E-32: Eine gestreckte Hand läge nicht an: Die Prüfung oben misst wirklich die Haltung", () => {
  const curl = { bend: [0, 0, 0] as [number, number, number] }, open = handAt(made.wrists.lower, { thumb: { bend: [-40, 0, 0] }, index: curl, middle: curl, ring: curl, pinky: curl }), upper = solid(made.upper.filter((g) => g.name !== "palm"));
  assert.ok(Math.min(...open.find((g) => g.name === "index")!.limbs.map((l) => upper(l.b) - l.rb)) > 0.016);
});
