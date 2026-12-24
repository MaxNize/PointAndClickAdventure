// Hinter dem Rahmen darf man nirgends den Rand der Landschaft sehen, weder aus dem Saal noch von innen, und sie muss so sein, wie Lio sagt.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { LIMITS } from "../../src/features/director/follow.ts";
import type { Room3D } from "../../src/world/schema.ts";
import { ASPECT, followed, viewAt } from "../../src/world/standardView.ts";
import { createKit } from "../kit/index.ts";
import { GROUND, landscape, MAN, OPENING, REAR, WALKERS, type Shares } from "./landschaft.ts";

const shares: Partial<Shares> = {}, geometry = landscape(createKit("fluchtpunkt").kit, shares), index = geometry.index!.array;
const position = geometry.getAttribute("position"), normal = geometry.getAttribute("normal"), room = JSON.parse(fs.readFileSync(new URL("../../world3d/galerie/base.json", import.meta.url), "utf8")) as Room3D;
/** Je Dreieck Ecke, zwei Kanten und Normale. Raycaster von three braucht für dieselben 5.000 Strahlen fast eine Minute. */
const faces = Float64Array.from({ length: index.length * 4 }), corner = (i: number) => new Vector3().fromBufferAttribute(position, index[i]!);
for (let f = 0; f < index.length; f += 3) { const a = corner(f), u = corner(f + 1).sub(a), v = corner(f + 2).sub(a); faces.set([...a, ...u, ...v, ...u.clone().cross(v)], f * 4); }
/** Vorderstes Dreieck, das seine Vorderseite zeigt: `bild` zeichnet keine Rückseiten, ein Strich mit falschem Umlaufsinn wäre ein Loch. */
function hit(from: Vector3, to: Vector3): { normal: Vector3 } | undefined {
  const { x: dx, y: dy, z: dz } = to, F = faces;
  let best = Infinity, found: [number, number, number] | undefined;
  for (let k = 0; k < F.length; k += 12) {
    const nx = F[k + 9]!, ny = F[k + 10]!, nz = F[k + 11]!, det = -(dx * nx + dy * ny + dz * nz);
    if (det <= 1e-14) continue;
    const ax = from.x - F[k]!, ay = from.y - F[k + 1]!, az = from.z - F[k + 2]!, t = (ax * nx + ay * ny + az * nz) / det;
    if (t <= 1e-4 || t >= best) continue;
    const cx = ay * dz - az * dy, cy = az * dx - ax * dz, cz = ax * dy - ay * dx, u = (F[k + 6]! * cx + F[k + 7]! * cy + F[k + 8]! * cz) / det, v = -(F[k + 3]! * cx + F[k + 4]! * cy + F[k + 5]! * cz) / det;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) { best = t; found = [k / 4, u, v]; }
  }
  if (!found) return undefined;
  // Zwischen den Ecken gemischt, wie im Bild
  const [f, u, v] = found, n = (i: number) => new Vector3().fromBufferAttribute(normal, index[f + i]!);
  return { normal: n(0).multiplyScalar(1 - u - v).addScaledVector(n(1), u).addScaledVector(n(2), v).normalize() };
}

test("FA-E-32: fluchtpunkt: aus jeder Kameralage ist die Öffnung ganz mit Landschaft gefüllt", () => {
  const orbit = (deg: number, far: number, y: number): [number, number, number] => { const a = (deg * Math.PI) / 180; return [far * Math.sin(a), y, 5 + far * Math.cos(a)]; };
  // Drehbereich in drei Entfernungen, dazu Kopfhöhe dicht vor dem Bild, schräg von beiden Seiten
  const eyes = [...[-22, -11, 0, 11, 22].flatMap((d) => [orbit(d, 10.2, 2.2), orbit(d, 5, 2.6), orbit(d, 2, 1.5)]), [-2.6, 1.6, 2.2], [2.6, 1.6, 2.2], [0, 1.7, 3]] as [number, number, number][];
  const missing: string[] = [];
  for (const eye of eyes) for (let i = 0; i <= 8; i++) for (let j = 0; j <= 5; j++) {
    const from = new Vector3(...eye), to = new Vector3(OPENING.half * (i / 4 - 1), OPENING.bottom + 0.05 + ((OPENING.top - OPENING.bottom - 0.05) * j) / 5, 0);
    if (!hit(from, to.sub(from).normalize())) missing.push(`${eye.map((v) => v.toFixed(1))} durch ${i}/${j}`);
  }
  assert.deepEqual(missing, []);
});

test("FA-E-32: fluchtpunkt: 40 m tief, nichts ragt in den Saal oder dahinter hinaus", () => {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  assert.ok(Math.abs(min.z + 40) < 0.01 && max.z <= -0.05, `z ${min.z} bis ${max.z}`);
});

test("FA-E-32: fluchtpunkt: von 20 Plätzen auf dem Weg ist jede Blickrichtung gefüllt, bis an die Drehgrenzen", () => {
  const missing: string[] = [], away: string[] = [], yaw = room.annex!.bild!.yaw!;
  for (const y of [-150, -600, -1100, -1700, -2390]) for (const x of [790, 870, 1000, 1130]) {
    const view = followed(viewAt(room, [x, y]), [x, y]), camera = new PerspectiveCamera(40, ASPECT);
    // Raumlokal nach Asset: Das Bild steht auf x 4,8 m. Jeder Platz schaut in eine Ecke des Drehbereichs und geradeaus.
    const eye = new Vector3(view.position[0] - 4.8, view.position[1], view.position[2]), focus = new Vector3(x * 0.005 - 4.8, 1.3, y * 0.005), target = new Vector3(view.target[0] - 4.8, view.target[1], view.target[2]);
    for (const [a, b] of [[0, 0], [-yaw, LIMITS.down], [yaw, LIMITS.up], [-yaw, LIMITS.up], [yaw, LIMITS.down]] as const) {
      const turn = (p: Vector3) => { const off = p.clone().sub(focus), side = new Vector3(off.z, 0, -off.x).normalize(); return off.applyAxisAngle(side, (-b * Math.PI) / 180).applyAxisAngle(new Vector3(0, 1, 0), (a * Math.PI) / 180).add(focus); };
      camera.position.copy(turn(eye));
      camera.position.y = Math.max(0.6, camera.position.y);
      camera.lookAt(turn(target));
      camera.updateMatrixWorld();
      for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) {
        const ray = new Vector3(i / 3, j / 2, 0.5).unproject(camera).sub(camera.position).normalize(), found = hit(camera.position, ray), wall = camera.position.clone().addScaledVector(ray, -camera.position.z / ray.z);
        const through = ray.z > 0 && Math.abs(wall.x) < OPENING.half + 0.01 && wall.y > OPENING.bottom - 0.01 && wall.y < OPENING.top + 0.01;
        if (!found && !through) missing.push(`Lio ${x}/${y}, ${a}/${b}, Strahl ${i}/${j}`);
        // Zeigt die Normale vom Auge weg, rechnet die Verdeckung der Bildkette die Farbe schwarz.
        if (found && found.normal.dot(ray) > 0.35) away.push(`Lio ${x}/${y} Strahl ${i}/${j}`);
      }
    }
  }
  assert.deepEqual(missing, []);
  assert.deepEqual(away, []);
});

test("FA-E-32: fluchtpunkt: alle drei Wanderer sind 1,70 m groß und stehen auf dem Boden", () => {
  const tops = WALKERS.map(({ x, d }) => { let top = 0, low = 9; for (let i = 0; i < position.count; i++) { const y = position.getY(i), off = Math.hypot(position.getX(i) - x, position.getZ(i) + d); if (off < 0.14 && y > GROUND + 0.2) top = Math.max(top, y); if (off < 0.3 && y > GROUND - 0.01) low = Math.min(low, y); } return { top: top - GROUND, low: low - GROUND }; });
  for (const { top, low } of tops) assert.ok(Math.abs(top - MAN) < 0.03 && low < 0.03, JSON.stringify(tops));
});

test("FA-E-32: fluchtpunkt: vor der Nische ist Platz für die Rückseite des Rahmens", () => {
  // Rohholz bis x ±1,95 m, y 3,41 m und z −0,16 m. Nur das Gras am Boden darf davor stehen.
  let nearest = 0;
  for (let i = 0; i < position.count; i++) if (Math.abs(position.getX(i)) < 1.97 && position.getY(i) > 0.75 && position.getY(i) < 3.43 && position.getZ(i) > -1) nearest = Math.min(nearest, position.getZ(i));
  assert.ok(nearest > -0.1 && REAR.half > 1.97 && REAR.top > 3.43, `${nearest} m`);
});

test("FA-E-32: fluchtpunkt: Dreiecke je Teil bleiben in der Aufteilung des Plans", () => {
  const { himmel = 0, boden = 0, pappeln = 0, wanderer = 0, mauer = 0 } = shares;
  assert.ok(himmel && boden && pappeln && wanderer && mauer);
  assert.ok(himmel + boden + pappeln + wanderer + mauer <= 62500, JSON.stringify(shares));
});
