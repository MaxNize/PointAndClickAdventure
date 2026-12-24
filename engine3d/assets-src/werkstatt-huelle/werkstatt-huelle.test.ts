// Was man der Hülle nicht ansieht, bis die Kamera dreht oder ein Möbel dazukommt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Mesh, Vector3, type Object3D } from "three";
import { createKit } from "../kit/index.ts";
import huelle from "./index.ts";
import { DOOR, FRONT, ROOM } from "./measures.ts";

const { kit } = createKit(huelle.id), root = await huelle.build(kit) as Object3D;
type Face = { material: string; corners: Vector3[]; normal: Vector3; center: Vector3 };
const faces: Face[] = [];
root.updateMatrixWorld(true);
root.traverse((o) => {
  if (!(o instanceof Mesh)) return;
  const g = o.geometry, p = g.attributes.position, at = (i: number) => new Vector3().fromBufferAttribute(p, g.index ? g.index.getX(i) : i).applyMatrix4(o.matrixWorld);
  for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
    const corners = [at(i), at(i + 1), at(i + 2)], [a, b, c] = corners;
    faces.push({ material: (o.material as { name: string }).name.replace("mat:", ""), corners, normal: b.clone().sub(a).cross(c.clone().sub(a)).normalize(), center: a.clone().add(b).add(c).divideScalar(3) });
  }
});
const say = (f: Face | undefined) => (f ? `${f.material} bei ${f.center.toArray().map((v) => v.toFixed(2))}` : "");

test("FA-E-32: Vorderwand: aus keinem erlaubten Kamerawinkel ist eine ihrer Flächen von hinten zu sehen", () => {
  // Ohne die Fußleisten der Seitenwände, die hier in den Ecken enden
  const front = faces.filter((f) => /ziegel|holz/.test(f.material) && f.corners.every((c) => c.z > FRONT - 0.07 && c.z <= FRONT + 0.001 && c.y > -0.1 && c.y < 4.1 && c.x > 0.06 && c.x < ROOM.w - 0.06));
  assert.ok(front.length > 700, `nur ${front.length} Flächen gefunden`);
  // 20 Grad gedreht und halber Bildwinkel 28,5 seitlich, 18,4 und 17 Grad in der Höhe
  for (const side of [-48.5, -20, 0, 20, 48.5]) for (const down of [-22, 0, 20, 35.5]) {
    const a = (side * Math.PI) / 180, b = (down * Math.PI) / 180, view = new Vector3(Math.sin(a) * Math.cos(b), -Math.sin(b), -Math.cos(a) * Math.cos(b));
    const seen = front.find((f) => f.normal.dot(view) < -1e-6);
    assert.equal(seen, undefined, `Blick ${side}, ${down}: ${say(seen)}`);
  }
  const end = faces.find((f) => f.material === "holz-dunkel" && f.center.y > 4.1 && f.center.y < 4.38 && f.center.z > FRONT - 0.05 && f.normal.z > 0.1);
  assert.equal(end, undefined, `Kopfende eines Balkens zur Kamera: ${say(end)}`);
});

test("FA-E-32: Türöffnung ist frei und genau so groß wie im Grundriss", () => {
  const within = faces.find((f) => f.material !== "schnitt" && f.center.x > ROOM.w - 0.09 && f.center.x < ROOM.w + 0.14 && f.center.z > DOOR.from + 0.002 && f.center.z < DOOR.to - 0.002 && f.center.y > 0.01 && f.center.y < DOOR.height - 0.002);
  assert.equal(within, undefined, say(within));
  const wall = faces.filter((f) => f.material === "ziegel").flatMap((f) => f.corners).filter((c) => Math.abs(c.x - ROOM.w) < 1e-6 && c.y > 0.4 && c.y < 2);
  assert.ok(wall.some((c) => Math.abs(c.z - DOOR.from) < 1e-6) && wall.some((c) => Math.abs(c.z - DOOR.to) < 1e-6));
});

test("FA-E-32: Nichts steht in den Laufwegen, und wo Möbel bündig stehen, ist die Wand flach", () => {
  const inRoom = faces.find((f) => f.corners.some((c) => c.y > 0.02 && c.y < 2.2 && c.x > 0.27 && c.x < ROOM.w - 0.27 && c.z > 0.27 && c.z < ROOM.d - 0.1));
  assert.equal(inRoom, undefined, say(inRoom));
  const [a, b] = [8.05, 8.65] /* Spind */, bump = faces.find((f) => f.material !== "dielen" && f.corners.some((c) => c.x > a + 0.02 && c.x < b - 0.02 && c.y > 0.02 && c.y < 1.8 && c.z > 0.002 && c.z < 0.3));
  assert.equal(bump, undefined, say(bump));
});

test("FA-E-32: Dielen reichen unter der Vorderwand hindurch, so weit die gedrehte Kamera den Boden sieht", () => {
  // Weitester Punkt am unteren Bildrand: z 7,04 bei Drehung 18, Neigung −4, Abstand × 1,08
  for (let x = 0.4; x < ROOM.w; x += 0.4) for (const z of [5.45, 6.2, 7.04]) assert.ok(faces.some((f) => f.material === "dielen" && f.normal.y > 0.9 && Math.min(...f.corners.map((c) => c.x)) < x + 0.02 && Math.max(...f.corners.map((c) => c.x)) > x - 0.02 && Math.min(...f.corners.map((c) => c.z)) <= z && Math.max(...f.corners.map((c) => c.z)) >= z), `Loch im Boden bei ${x.toFixed(1)}, ${z}`);
});
