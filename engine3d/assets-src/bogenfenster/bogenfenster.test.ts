// Fenster und Stadt aus allen Blickwinkeln, die das Spiel erlaubt. Koordinaten wie im Asset: x = 0 Fenstermitte.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Mesh, Ray, Vector3, type Object3D } from "three";
import { createKit } from "../kit/index.ts";
import { TOWER } from "./city.ts";
import fenster from "./index.ts";
import { ARCH, windowHole } from "./measures.ts";

const { kit } = createKit(fenster.id), root = await fenster.build(kit) as Object3D, meshes: { name: string; mesh: Mesh }[] = [];
root.updateMatrixWorld(true);
root.traverse((o) => { if (o instanceof Mesh) meshes.push({ name: (o.material as { name: string }).name.replace("mat:", ""), mesh: o }); });
const triangles = (names: RegExp) => meshes.filter((m) => names.test(m.name)).flatMap(({ mesh }) => {
  const { geometry: g } = mesh, p = g.attributes.position, at = (i: number) => new Vector3().fromBufferAttribute(p, g.index ? g.index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
  return Array.from({ length: (g.index?.count ?? p.count) / 3 }, (_, i) => [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)] as const);
});
/** Augen des Spielers: Mitte und Rand der Folgekamera, gedreht, gekippt, halb herangezoomt, und die Türfahrt. */
const EYES: [number, number, number][] = [[0, 2.5, 11.3]];
for (const follow of [-1.2, 0, 1.2]) for (const yaw of [-20, 0, 20]) for (const pitch of [0.4, 4.4, 18.4]) for (const zoom of [0.5, 1.08]) {
  const a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180, d = 9.83 * zoom;
  EYES.push([Math.max(-4.5, Math.min(4.5, follow * (zoom < 1 ? 3 : 1) + d * Math.sin(a) * Math.cos(b))), 1.75 + d * Math.sin(b), 1.5 + d * Math.cos(a) * Math.cos(b)]);
}
EYES.push([4.5, 1.65, 1.5], [3, 1.7, 1.5], [1.5, 1.8, 3]);

test("FA-E-32: Durch keine Scheibe sieht man ins Leere", () => {
  const behind = triangles(/^(himmel|bild)$/), hit = new Vector3(), hole = windowHole();
  for (const eye of EYES) for (const u of [-0.95, -0.5, 0, 0.5, 0.95]) for (const y of [2.52, 2.9, 3.3, 3.78]) {
    const x = (u * ARCH.width) / 2;
    if (y > hole.center[1] + Math.sqrt(hole.radius ** 2 - x * x)) continue;
    const from = new Vector3(...eye), ray = new Ray(from, new Vector3(x, y, 0).sub(from).normalize()), out = ray.at(-from.z / ray.direction.z + -0.4 / ray.direction.z, new Vector3());
    // Trifft der Blick vorher die Laibung, ist nichts zu prüfen
    if (Math.abs(out.x) > ARCH.width / 2 || out.y < ARCH.sill || out.y > hole.center[1] + Math.sqrt(hole.radius ** 2 - out.x ** 2)) continue;
    assert.ok(behind.some(([a, b, c]) => ray.intersectTriangle(a, b, c, true, hit)), `Auge ${eye.map((v) => v.toFixed(2))} durch ${x.toFixed(2)}, ${y}`);
  }
});

test("FA-E-32: Stadt und Himmel bleiben hinter der Wand und außerhalb der Rotunde", () => {
  for (const [a, b, c] of triangles(/^(himmel|bild)$/)) for (const p of [a, b, c]) {
    assert.ok(p.z < -0.5, `z ${p.z}`);
    assert.ok(Math.hypot(p.x - 11.2, p.z - 1.5) > 6.4, `in der Rotunde: ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
  }
});

test("FA-E-32: Beim Drehen um 40 Grad wandert der Uhrturm um mehr als zwei Scheiben", () => {
  const seen = (eye: number) => { const x = 9.77 * Math.sin((eye * Math.PI) / 180), z = 1.5 + 9.77 * Math.cos((eye * Math.PI) / 180); return x + ((TOWER.x - x) * z) / (z - TOWER.z); };
  assert.ok(Math.abs(seen(20) - seen(-20)) > 1.3, `nur ${(seen(20) - seen(-20)).toFixed(2)} m`);
});

test("FA-E-32: Laibung sitzt auf dem Loch der Hülle, kein Attribut enthält NaN", () => {
  const hole = windowHole().outline.map(([x, y]) => [x - ARCH.x, y]), front = triangles(/^ziegel$/).flat().filter((p) => Math.abs(p.z - 0.002) < 1e-6);
  for (const [x, y] of hole) assert.ok(front.some((p) => Math.hypot(p.x - x, p.y - y) < 1e-5), `Umriss ${x}, ${y}`);
  for (const { name, mesh } of meshes) for (const [key, a] of Object.entries(mesh.geometry.attributes)) assert.ok((a.array as Float32Array).every(Number.isFinite), `${name} ${key}`);
});
