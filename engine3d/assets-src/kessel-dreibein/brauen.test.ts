// Nahe Ansicht fürs Brauen (FA-E-66): Die offene Klappe des Ofens daneben bleibt aus dem Bild. Ihr Schatten ist gebacken, ausblenden geht nicht.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { type BufferAttribute, Group, MathUtils, Mesh, type Object3D, PerspectiveCamera, Vector3 } from "three";
import { calmApproach } from "../../src/features/timing/check.ts";
import type { Room3D } from "../../src/world/schema.ts";
import { METERS_PER_UNIT } from "../../src/world/roomShape.ts";
import athanor from "../athanor/index.ts";
import { createKit } from "../kit/index.ts";
import { LEVEL } from "./pot.ts";

const read = (file: string) => JSON.parse(fs.readFileSync(new URL(`../../kapitel1/world3d/lehrsaal/${file}`, import.meta.url), "utf8"));
const { cameras } = read("cameras.json") as Pick<Room3D, "cameras">, { assets } = read("base.json") as { assets: { id: string; at: [number, number]; rotationY?: number }[] };
const VIEW = "kessel-brauen", WIDE = 16 / 9;
const place = (id: string, model: Object3D) => { const { at, rotationY = 0 } = assets.find((a) => a.id === id)!, g = new Group(); g.position.set(at[0] * METERS_PER_UNIT, 0, at[1] * METERS_PER_UNIT); g.rotation.y = MathUtils.degToRad(rotationY); g.add(model); g.updateMatrixWorld(true); return g; };
function eye(aspect: number) {
  const { position, target, fov } = cameras[VIEW]!, camera = new PerspectiveCamera(fov, aspect);
  camera.position.set(...position); camera.lookAt(new Vector3(...target)); camera.updateMatrixWorld(true);
  return camera;
}

test("FA-E-66: Die Fahrt an den Kessel ist ruhig, und am Ziel ist kein Punkt der Ofenklappe im Bild", async () => {
  assert.ok(calmApproach(cameras, { view: VIEW, wide: 20, sec: 4.5 }));
  const flap = place("athanor", (await athanor.build(createKit("athanor").kit)) as Object3D).getObjectByName("pivot:ofenklappe")!, camera = eye(WIDE);
  let rightmost = -Infinity;
  flap.traverse((o) => { if (!(o instanceof Mesh)) return; const p = o.geometry.getAttribute("position") as BufferAttribute; for (let i = 0; i < p.count; i++) { const v = o.localToWorld(new Vector3().fromBufferAttribute(p, i)).project(camera); if (Math.abs(v.y) <= 1) rightmost = Math.max(rightmost, v.x); } });
  assert.ok(rightmost < -1.01 && rightmost > -2, `am weitesten rechts bei ${rightmost}, der Bildrand ist −1`);
});

test("FA-E-66: Am Ziel sind der ganze Sud und die Glut zu sehen", () => {
  const { at } = assets.find((a) => a.id === "kessel-dreibein")!, camera = eye(WIDE);
  for (const [r, y] of [[0.36, LEVEL + 0.03], [0.25, 0.08]] as const) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 2 * Math.PI, v = new Vector3(at[0] * METERS_PER_UNIT + r * Math.cos(a), y, at[1] * METERS_PER_UNIT + r * Math.sin(a)).project(camera);
    assert.ok(Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95, `${y} m: ${v.x}, ${v.y}`);
  }
});
