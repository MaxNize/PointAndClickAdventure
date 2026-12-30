// Standfackeln und Posten im Wachgang: Die gebackenen Lampen stehen frei, und gelöscht glüht nichts mehr.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, type Material, type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { GAPS, PIER } from "../wachgang-huelle/plan.ts";
import posts from "../wachgang-posten/index.ts";
import torches from "./index.ts";

const built = (asset: typeof torches) => { const root = asset.build(createKit(asset.id).kit) as Object3D; root.updateMatrixWorld(true); return root; };
const root = built(torches), lights = (JSON.parse(fs.readFileSync(new URL("../../kapitel2/world3d/wachgang/lights.json", import.meta.url), "utf8")) as { lights: Record<string, { position: [number, number, number] }> }).lights;
const nameOf = (o: Object3D): string => (o.userData.name as string | undefined) ?? o.name;
const inside = (o: Object3D | null, name: string): boolean => o !== null && (nameOf(o) === name || inside(o.parent, name));
/** Sichtbare Netze, Klickkörper zählen nicht */
function meshes(from: Object3D): Mesh[] {
  const all: Mesh[] = [];
  from.traverse((o) => { if ((o as Mesh).isMesh && !nameOf(o).startsWith("hotspot:")) all.push(o as Mesh); });
  return all;
}
/** Glut leuchtet selbst oder ist hell gemalt. Schwarzes Holz ist auch gemalt, aber dunkel. */
function glows(m: Mesh): boolean {
  const name = (m.material as Material).name, color = m.geometry.getAttribute("color");
  if (name !== "mat:bild") return name.startsWith("mat:leuchten-");
  return Array.from({ length: color.count }, (_, i) => color.getX(i)).some((red) => red > 0.5);
}

test("FA-E-32: Die gebackene Lampe jeder Standfackel steht mindestens 15 cm neben Korb und Holz", () => {
  const p = new Vector3();
  for (const n of [1, 2, 3, 4]) {
    const lamp = new Vector3(...lights[`fackel-${n}`]!.position);
    let near = 9;
    for (const m of meshes(root)) { const at = m.geometry.getAttribute("position"); for (let i = 0; i < at.count; i++) near = Math.min(near, p.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld).distanceTo(lamp)); }
    assert.ok(near > 0.15 && near < 0.4, `Fackel ${n}: ${near.toFixed(3)} m`);
  }
});
test("FA-E-32: Alles Glühende gehört zum Raumteil seiner Fackel, gelöscht bleiben Eisen, Holz und Asche", () => {
  const hot = meshes(root).filter(glows);
  for (const [i, x] of GAPS.entries()) {
    const own = hot.filter((m) => inside(m, `part:fackel-${i + 1}-brennt`)), cold = meshes(root).filter((m) => !glows(m) && Math.abs(new Box3().setFromObject(m).getCenter(new Vector3()).x - x) < 0.3);
    assert.ok(own.length > 0 && own.every((m) => Math.abs(new Box3().setFromObject(m).getCenter(new Vector3()).x - x) < 0.3), `Fackel ${i + 1}`);
    assert.ok(cold.length > 20, `Fackel ${i + 1}: zu wenig bleibt stehen`);
  }
  assert.ok(hot.every((m) => [1, 2, 3, 4].some((n) => inside(m, `part:fackel-${n}-brennt`))));
});
test("FA-E-32: Becher und Krug stehen dicht am Pfeiler, vor ihnen bleibt der Gang frei", () => {
  const box = new Box3();
  for (const m of meshes(built(posts))) { box.setFromObject(m); assert.ok(box.min.z > PIER.front && box.max.z < 1.35, `${box.min.z} bis ${box.max.z}`); assert.ok(inside(m, "part:posten-1-leer") || inside(m, "part:posten-2-leer")); }
});
