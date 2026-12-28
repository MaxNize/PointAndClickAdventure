import assert from "node:assert/strict";
import { test } from "node:test";
import { type Mesh, type Object3D, Vector3 } from "three";
import nightstand from "../nachttisch/index.ts";
import regina from "../bett-rechts/index.ts";
import { paintAOTree } from "../kit/ao.ts";
import { createKit } from "../kit/index.ts";
import vita from "./index.ts";

/** Eigene Knoten rechnen ohne Wand, sie waren nie betroffen */
const loose = (node: Object3D | null): boolean => !!node && (/^(pivot|part|hotspot):/.test(node.name) || loose(node.parent));

for (const { id, build } of [vita, regina, nightstand]) test(`FA-E-40: ${id}: Die hintere Hälfte ist nicht schwarz, als steckte sie in der Wand`, async () => {
  const session = createKit(id), model = await build(session.kit), at = new Vector3(), black = [0, 0], count = [0, 0];
  paintAOTree(model, session.ambient() || {});
  model.traverse((node) => {
    const { geometry, matrixWorld, isMesh } = node as Mesh;
    if (!isMesh || loose(node)) return;
    const { position, color } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const back = at.fromBufferAttribute(position, i).applyMatrix4(matrixWorld).z < 0 ? 1 : 0;
      count[back] += 1;
      if (color.getX(i) < 0.004) black[back] += 1;
    }
  });
  const [front, back] = black.map((n, i) => n / count[i]);
  assert.ok(back < front + 0.2, `schwarz: hinten ${(back * 100).toFixed(0)} %, vorn ${(front * 100).toFixed(0)} %`);
});
