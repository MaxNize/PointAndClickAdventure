// Die Schalenstücke: aus jeder Ansicht frei von Köpfen, die großen über dem Horizont, alle tief im Krater und ringsum geschlossen.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { type Mesh, PerspectiveCamera, Vector3 } from "three";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import asset from "./index.ts";
import { PIECES } from "./plan.ts";

const { kit } = createKit("platz-abend-scherben"), root = await asset.build(kit), meshes: Mesh[] = [];
root.updateMatrixWorld(true);
root.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/platz-abend", file), "utf8"));
type View = { position: V3; target: V3; fov: number };
const saved = read("cameras.json").cameras as Record<string, View>, VITA: V3 = [7.1, 1.45, 4.7], ASSENTIOR: V3 = [3.9, 1.45, 5], GUTTA: V3 = [7.8, 1.45, 4.1], LAST: V3 = [4.75, 1.45, 5.1];
const total = (x: number): View => ({ position: [x, 1.35, 13.6], target: [x, 1.8, 1.6], fov: 34 });
/** Ansicht und die Köpfe, die darin frei vor dem Himmel stehen */
const VIEWS: Record<string, [View, V3[]]> = {
  "Totale bei der Ankunft": [total(4.75), [[2.5, 1.45, 6], ASSENTIOR, GUTTA]], "Totale im Gespräch": [total(6.05), [VITA, ASSENTIOR, GUTTA]],
  Wahl: [saved["gespraech-s6w5-wahl-player"]!, [VITA, ASSENTIOR, GUTTA]], Gutta: [saved["gespraech-s6w5-ankunft-cognitio-gutta-professor"]!, [VITA, GUTTA]],
  Vita: [saved["gespraech-s6w5-ankunft-player"]!, [VITA, GUTTA]], Assentior: [saved["gespraech-s6w5-wahl-assentior-atramentum"]!, [ASSENTIOR]], "letztes Gespräch": [saved["gespraech-s6w5-letztes-player"]!, [ASSENTIOR, LAST]],
};
const cameraOf = ({ position, target, fov }: View) => { const c = new PerspectiveCamera(fov, 16 / 9, 0.1, 100); c.position.set(...position); c.lookAt(...target); c.updateMatrixWorld(); return c; };
/** Das liegende Stück: Es steckt nicht in der Grube, sondern in der Stufe davor. */
const LYING = 2;
/** Alle Ecken eines Stücks im Bild, senkrecht −1 bis 1, waagerecht im selben Maß */
const shown = (camera: PerspectiveCamera, mesh: Mesh) => { const p = mesh.geometry.attributes.position!; return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i).project(camera)).filter((v) => v.z < 1).map((v) => [v.x * camera.aspect, v.y] as const); };

test("FA-E-37: In keiner Ansicht des Abendplatzes steht ein Schalenstück hinter einem Kopf", () => {
  for (const [name, [view, heads]] of Object.entries(VIEWS)) {
    const camera = cameraOf(view), all = meshes.map((m) => shown(camera, m));
    for (const head of heads) {
      const at = new Vector3(...head).project(camera), size = 0.2 / camera.position.distanceTo(new Vector3(...head)) / Math.tan((view.fov * Math.PI) / 360);
      all.forEach((dots, i) => assert.ok(!dots.some(([x, y]) => Math.hypot(x - at.x * camera.aspect, y - at.y) < size), `${name}: Stück ${i} hinter dem Kopf bei x ${head[0]}`));
    }
  }
});
test("FA-E-37: Zwischen den beiden Figuren des letzten Gesprächs bleibt der Himmel leer", () => {
  const camera = cameraOf(VIEWS["letztes Gespräch"]![0]), [a, b] = [ASSENTIOR, LAST].map((p) => new Vector3(...p).project(camera).x * camera.aspect) as [number, number], horizon = new Vector3(3.96, 1.45, -1e4).project(camera).y;
  for (const m of meshes) assert.ok(!shown(camera, m).some(([x, y]) => x > a && x < b && y > horizon - 0.1));
});
test("FA-E-32: Die zwei großen Stücke ragen über den Horizont, die übrigen bleiben unter Augenhöhe, eines liegt oben auf der Stufe, keines erreicht die Schattenbilder", () => {
  meshes.forEach((m, i) => {
    m.geometry.computeBoundingBox();
    const { min, max } = m.geometry.boundingBox!;
    if (i < 2) assert.ok(max.y > 2.5 && max.y < 9, `Stück ${i}: ${max.y.toFixed(2)}`); else assert.ok(max.y > (i === LYING ? -1 : 0) && max.y < 1.3, `Stück ${i}: ${max.y.toFixed(2)}`);
    // Die Grube ist 6,15 m tief, die Stufe liegt bei −1,95.
    assert.ok(min.y < (i === LYING ? -2.6 : -5.6), `Stück ${i} schwebt, tiefster Punkt ${min.y.toFixed(2)}`);
    assert.ok(max.z < -3, `Stück ${i} ragt bis z ${max.z.toFixed(2)} auf die Bank`);
  });
  const right = shown(cameraOf(total(4.75)), meshes[0]!).filter(([, y]) => y > -0.12);
  assert.ok(Math.max(...right.map(([x]) => x)) < 16 / 9 && Math.max(...right.map(([x]) => x)) - Math.min(...right.map(([x]) => x)) > 0.1, "rechts ist es in der Totale ganz im Bild");
});
test("FA-E-32: Jedes Schalenstück ist ein geschlossener Körper", () => {
  assert.equal(meshes.length, PIECES.length);
  // Bei einem geschlossenen Körper hebt sich die Summe aller Flächen auf.
  meshes.forEach((m, i) => {
    const p = m.geometry.attributes.position!, k = m.geometry.index!.array, [a, b, c, sum] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    let area = 0;
    for (let t = 0; t < k.length; t += 3) { a.fromBufferAttribute(p, k[t]!); b.fromBufferAttribute(p, k[t + 1]!).sub(a); c.fromBufferAttribute(p, k[t + 2]!).sub(a); b.cross(c); area += b.length(); sum.add(b); }
    assert.ok(sum.length() / area < 0.06, `Stück ${i} ist offen: ${(sum.length() / area).toFixed(3)}`);
  });
});
test("FA-E-86: In der Erinnerung ist kein Schalenstück zu sehen", () => {
  assert.deepEqual(root.children.map((o) => o.name), ["part:heute-scherben"]);
  assert.ok(read("licht.json").parts.heute.drives.some((d: { do: string; node: string; fadeMs?: number }) => d.do === "show" && d.node === "part:heute-scherben" && !d.fadeMs));
});
