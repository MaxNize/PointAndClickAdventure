import { test } from "node:test";
import assert from "node:assert/strict";
import { Mesh, Vector3, type Object3D } from "three";
import { ARCH } from "../bogenfenster/measures.ts";
import { createKit } from "../kit/index.ts";
import { STEAM } from "../siegelpresse/layout.ts";
import { BEAM } from "../werkstatt-huelle/measures.ts";
import rohre from "./index.ts";

const root = await rohre.build(createKit(rohre.id).kit) as Object3D, points: Vector3[] = [];
root.updateMatrixWorld(true);
root.traverse((o) => { if (o instanceof Mesh) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) points.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); } });

test("FA-E-32: Leitung läuft zwischen Fensterscheitel und Hauptbalken durch und berührt keinen", () => {
  const window = points.filter((p) => Math.abs(p.x - ARCH.x) < ARCH.width / 2), under = points.filter((p) => Math.abs(p.z - BEAM.z) < BEAM.depth / 2);
  assert.ok(window.length > 100 && under.length > 100);
  assert.ok(Math.min(...window.map((p) => p.y)) > ARCH.crown + 0.005, `Unterkante ${Math.min(...window.map((p) => p.y))}`);
  assert.ok(Math.max(...under.map((p) => p.y)) < BEAM.bottom - 0.002, `Oberkante ${Math.max(...under.map((p) => p.y))}`);
});

test("FA-E-32: Fallrohr endet auf dem Flansch der Presse", () => {
  const low = Math.min(...points.map((p) => p.y)), end = points.filter((p) => p.y < low + 0.021), middle = end.reduce((s, p) => s.add(p), new Vector3()).divideScalar(end.length);
  assert.ok(low - STEAM.at[1] >= 0 && low - STEAM.at[1] < 0.004, `Fuge ${low - STEAM.at[1]}`);
  assert.ok(Math.abs(middle.x - (7 + STEAM.at[0])) < 0.004 && Math.abs(middle.z - (0.6 + STEAM.at[2])) < 0.004, `Mitte ${middle.x}, ${middle.z}`);
});
