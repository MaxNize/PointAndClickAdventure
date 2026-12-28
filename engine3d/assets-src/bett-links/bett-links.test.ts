import assert from "node:assert/strict";
import { test } from "node:test";
import { type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import bed from "./index.ts";

/** Raster der Strahlen (m). Die Decke reicht vom Fußende bis unter das Laken bei x = 0,5, dahinter liegt die Matratze offen. */
const STEP = 0.01, X0 = -0.77, Z0 = -0.4, NX = 127, NZ = 81;
const inside = (node: Object3D | null, name: string): boolean => !!node && (node.name === name || inside(node.parent, name));

/** Wie weit P rechts der Kante AB liegt, in der Draufsicht und mal deren Länge */
const side = (a: Vector3, b: Vector3, x: number, z: number): number => (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);

/** Senkrechte Strahlen von oben: trägt je Rasterpunkt ein, wo sie das Dreieck treffen, wenn es das höchste ist */
function drop([a, b, c]: Vector3[], top: Float64Array): void {
  const area = side(a, b, c.x, c.z);
  if (Math.abs(area) < 1e-12) return;
  const cells = (v: number[], from: number, n: number): [number, number] => [Math.max(0, Math.ceil((Math.min(...v) - from) / STEP)), Math.min(n - 1, Math.floor((Math.max(...v) - from) / STEP))];
  const [i0, i1] = cells([a.x, b.x, c.x], X0, NX), [k0, k1] = cells([a.z, b.z, c.z], Z0, NZ);
  for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
    const x = X0 + i * STEP, z = Z0 + k * STEP, u = side(b, c, x, z) / area, v = side(c, a, x, z) / area, w = 1 - u - v;
    if (Math.min(u, v, w) >= -1e-9) top[i * NZ + k] = Math.max(top[i * NZ + k], u * a.y + v * b.y + w * c.y);
  }
}

function heights(meshes: Mesh[]): Float64Array {
  const top = new Float64Array(NX * NZ).fill(-Infinity);
  for (const { geometry, matrixWorld } of meshes) {
    const { position } = geometry.attributes, index = geometry.index!;
    for (let i = 0; i < index.count; i += 3) drop([0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(matrixWorld)), top);
  }
  return top;
}

test("FA-E-33: Von oben liegt über Vitas Matratze überall Decke, Laken oder Kissen", async () => {
  const model = await bed.build(createKit("bett-links").kit), cover: Mesh[] = [], below: Mesh[] = [];
  model.updateMatrixWorld(true);
  model.traverse((node) => {
    // Das Wolltuch zählt nicht als Decke: Es ist ein eigenes Teil und kann fehlen
    if (!(node as Mesh).isMesh || inside(node, "part:wolltuch")) return;
    (inside(node, "pivot:decke") || inside(node, "pivot:leinen") ? cover : below).push(node as Mesh);
  });
  const cloth = heights(cover), mattress = heights(below), bare: string[] = [];
  assert.ok(mattress.every((y) => y > 0.4), "Unter jedem Strahl liegt die Matratze");
  // 3 mm Abstand, damit nichts flimmert
  cloth.forEach((y, i) => { if (y < mattress[i] + 0.003) bare.push(`${(X0 + Math.floor(i / NZ) * STEP).toFixed(2)}/${(Z0 + (i % NZ) * STEP).toFixed(2)}`); });
  assert.equal(bare.length, 0, `${bare.length} von ${cloth.length} Stellen offen: ${bare.slice(0, 6).join(" ")}`);
});
