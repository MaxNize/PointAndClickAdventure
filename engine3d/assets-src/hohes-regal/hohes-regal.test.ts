import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Mesh, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import regal, { LEVELS, SIZE } from "./index.ts";

const root = await regal.build(createKit(regal.id).kit), points: Vector3[] = [];
root.updateMatrixWorld(true);
root.traverse((o) => { if (o instanceof Mesh) for (let i = 0, p = o.geometry.attributes.position; i < p.count; i++) points.push(new Vector3().fromBufferAttribute(p, i)); });

test("FA-E-32: hohes-regal: steht am Boden, bleibt aus der Wand und vor dem Laufweg", () => {
  const box = new Box3().setFromPoints(points);
  assert.ok(Math.abs(box.min.y) < 0.002, `Fuß bei ${box.min.y}`);
  assert.ok(box.min.z >= 0, `steckt ${-box.min.z} m in der Wand`);
  // Der Laufweg beginnt bei x 130 Einheiten = 0,65 m (grundriss.json), 10 cm Luft
  assert.ok(box.max.z < 0.55, `ragt ${box.max.z} m in den Raum`);
  assert.ok(box.max.y <= 2.76 && box.max.x <= SIZE.w / 2 + 0.005, "größer als im Grundriss, stößt an den Eckpfeiler");
});

test("FA-E-32: hohes-regal: nichts steckt im Fachboden darüber", () => {
  // Zwischen Vorder- und Hinterpfosten, wo nur Bretter und Waren sind: in der Dicke jedes Bodens liegen keine Punkte der Waren
  for (const y of LEVELS.slice(1)) assert.ok(!points.some((p) => Math.abs(p.x) < 0.58 && p.z > 0.03 && p.z < 0.38 && p.y > y - 0.021 && p.y < y - 0.006), `Ware ragt in den Boden bei ${y} m`);
});
