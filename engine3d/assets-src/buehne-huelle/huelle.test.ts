// Die Standardkamera steht hinter der Vorderwand. Alles, was dort hängt, muss von draußen unsichtbar sein, und kein Blick
// darf am dunklen Rahmen um den Saal vorbeigehen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Vector3, type BufferGeometry } from "three";
import { createKit } from "../kit/index.ts";
import { FRONT } from "./plan.ts";
import { treadTop } from "./podest.ts";
import { frontWall } from "./vorderwand.ts";

/** Standardkamera mit Drehen ±20°, Höhe −4 bis +14°, Zoom 0,5 bis 1,08 und Folgen, wie im Grundriss. */
function* cameras(): Generator<PerspectiveCamera> {
  const target = new Vector3(4.8, 2, 1.5), start = new Vector3(4.8, 2.9, 13.1).sub(target), radius = start.length(), lift = Math.asin(start.y / radius);
  for (const shift of [-0.96, 0, 0.96]) for (const turn of [-20, -10, 0, 10, 20]) for (const tilt of [-4, 0, 5, 9, 14]) for (const zoom of [0.5, 0.75, 1, 1.08]) {
    const camera = new PerspectiveCamera(36, 16 / 9, 0.1, 60), a = (turn * Math.PI) / 180, b = lift + (tilt * Math.PI) / 180, r = radius * zoom, aim = target.clone().setX(4.8 + shift);
    camera.position.set(aim.x + Math.sin(a) * Math.cos(b) * r, aim.y + Math.sin(b) * r, aim.z + Math.cos(a) * Math.cos(b) * r);
    if (Math.abs(camera.position.x - 4.8) > 4.5) camera.position.x = 4.8 + 4.5 * Math.sign(camera.position.x - 4.8);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    yield camera;
  }
}

test("FA-E-32: Vorderwand: keine Fläche ist von einer Kameralage draußen zu sehen", () => {
  const wall = frontWall(createKit("buehne-huelle").kit), a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), middle = new Vector3(), seen: string[] = [];
  const views = [...cameras()].filter((v) => v.position.z > FRONT);
  const check = (name: string, g: BufferGeometry) => {
    const p = g.attributes.position, index = g.index!;
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(p, index.getX(i)); b.fromBufferAttribute(p, index.getX(i + 1)); c.fromBufferAttribute(p, index.getX(i + 2));
      n.subVectors(b, a).cross(middle.subVectors(c, a)).normalize(); middle.copy(a).add(b).add(c).divideScalar(3);
      for (const v of views) {
        if (a.subVectors(v.position, middle).normalize().dot(n) < 0.005) continue;
        const s = middle.clone().project(v);
        if (Math.abs(s.x) < 1 && Math.abs(s.y) < 1 && s.z < 1) { seen.push(`${name} bei ${middle.toArray().map((q) => q.toFixed(2)).join(", ")}, Normale ${n.toArray().map((q) => q.toFixed(2)).join(", ")}`); return; }
      }
    }
  };
  for (const key of ["plaster", "relief", "wood", "cloth", "gold"] as const) wall[key].forEach((g, i) => check(`${key} ${i}`, g));
  assert.deepEqual(seen, []);
  // Rahmen aus `schnitt`: Die Bildecken treffen ihn oder den Raum, nie das Leere daneben
  wall.cut.computeBoundingBox();
  const { min, max } = wall.cut.boundingBox!, ray = new Vector3(), beside: string[] = [];
  for (const v of views) for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ray.set(x, y, 0.5).unproject(v).sub(v.position);
    const hit = ray.multiplyScalar((FRONT - v.position.z) / ray.z).add(v.position);
    if (hit.x < min.x || hit.x > max.x || hit.y < min.y || hit.y > max.y) beside.push(`${hit.x.toFixed(2)}, ${hit.y.toFixed(2)}`);
  }
  assert.deepEqual(beside, []);
});

test("FA-E-32: Treppe: Stufen folgen der Rampe des Grundrisses", () => {
  for (let i = 0; i < 6; i++) assert.ok(Math.abs(treadTop(i) - 0.95 * (1 - (i + 0.5) / 6)) < 1e-9);
});
