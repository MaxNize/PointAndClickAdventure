// Der Kessel im Raum: Türen und Fuß bleiben aus dem Laufweg, das Feuer passt in den Feuerraum, der Abgang trifft die
// Leitung des Zahnradwerks.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Vector3, type Mesh, type Object3D } from "three";
import { isInWalkable } from "@engine/core/geometry/polygon.ts";
import { createKit, type V3 } from "../kit/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import asset from "./index.ts";
import { FIRE, FRONT, FURNACE, GRATE, local, STEAM, toRoom } from "./layout.ts";

const json = (path: string) => JSON.parse(fs.readFileSync(`${ROOT}${path}`, "utf8"));
const root = (await asset.build(createKit("kessel").kit)) as Object3D;
root.updateMatrixWorld(true);

test("FA-E-32: Lio kommt nie mit dem Kessel in Berührung: Nichts unter 1,9 m ragt weiter als 5 cm in den Laufweg", () => {
  const { walkable } = json("content3d/rooms/maschinenraum/room.json"), p = new Vector3();
  let worst = 0;
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || (mesh.userData.name ?? mesh.name).startsWith("hotspot:")) return;
    const at = mesh.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
      if (p.y > 1.9) continue;
      const [x, , z] = toRoom(p.toArray() as unknown as V3);
      if (isInWalkable(walkable, [x / 0.005, z / 0.005])) worst = Math.max(worst, z - 465 * 0.005);
    }
  });
  assert.ok(worst < 0.05, `${(worst * 100).toFixed(1)} cm im Laufweg`);
});

test("FA-E-32: Flammen aus emitters.json passen zwischen die Wände und stehen auf den Kohlen", () => {
  const width = json("world3d/maschinenraum/emitters.json").emitters["glut-stark"].rate;
  assert.ok(width * 1.15 < FURNACE.half * 2 + 0.03, "Feuer breiter als der Feuerraum");
  assert.ok(FIRE[2] + width * 0.31 < FRONT.z && FIRE[2] - width * 0.31 > FURNACE.back, "Feuer tiefer als der Feuerraum");
  assert.ok(FIRE[1] > GRATE + 0.05 && FIRE[1] < GRATE + 0.13);
  assert.ok(FURNACE.front - FURNACE.back >= 0.45);
});

test("FA-E-32: Umrechnung in den Raum und zurück", () => {
  const p = local(STEAM.joint, STEAM.y, STEAM.z), q = toRoom(p);
  for (const [i, v] of [STEAM.joint, STEAM.y, STEAM.z].entries()) assert.ok(Math.abs(q[i] - v) < 1e-12);
});
