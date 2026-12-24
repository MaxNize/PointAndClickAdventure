import assert from "node:assert/strict";
import test from "node:test";
import { createKit } from "./index.ts";
import { weld } from "./solid.ts";

const { kit } = createKit("probe-sculpt"), { sdf, sculpt } = kit;
/** Offene oder mehrfach benutzte Kanten. */
const openEdges = (g: ReturnType<typeof sculpt.mesh>): number => {
  const { ids } = weld(g.attributes.position!.array), index = g.index!.array, edges = new Map<string, number>();
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) { const a = ids[index[i + k]!]!, b = ids[index[i + ((k + 1) % 3)]!]!, key = `${a}>${b}`; edges.set(key, (edges.get(key) ?? 0) + 1); }
  return [...edges].filter(([key, n]) => n !== 1 || edges.get(key.split(">").reverse().join(">")) !== 1).length;
};

test("FA-E-32: ausgedünntes Netz bleibt geschlossen, hält Zahl und Form", () => {
  const g = sculpt.mesh(sculpt.join([{ shape: sdf.ball([0, 0, 0], 0.2) }, { shape: sdf.ball([0.2, 0, 0], 0.12), k: 0.05 }]), { min: [-0.3, -0.3, -0.3], max: [0.4, 0.3, 0.3], cell: 0.02, triangles: 1200 });
  const p = g.attributes.position!, n = g.attributes.normal!;
  assert.ok(g.index!.count / 3 <= 1200 && g.index!.count / 3 > 1190);
  assert.equal(openEdges(g), 0);
  for (let i = 0; i < p.count; i++) if (p.getX(i) < 0) {
    const r = Math.hypot(p.getX(i), p.getY(i), p.getZ(i));
    assert.ok(Math.abs(r - 0.2) < 1e-3, `Abstand ${r}`);
    assert.ok((p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i)) / r > 0.99, "Normale nach außen");
  }
});

test("FA-E-32: Falten entlang einer Säule bekommen lange Dreiecke, enge Falten werden flach", () => {
  const post = sculpt.column([{ y: 0, x: 0.2, front: 0.2, back: 0.2, power: 2 }, { y: 1, x: 0.2, front: 0.2, back: 0.2, power: 2 }]);
  const around = (n: number) => (x: number, _y: number, z: number) => (n * Math.atan2(x, z)) / (2 * Math.PI);
  const g = sculpt.mesh(sculpt.drapery(post, around(12), () => 0.03), { min: [-0.3, -0.1, -0.3], max: [0.3, 1.1, 0.3], triangles: 1500 });
  assert.equal(openEdges(g), 0);
  const p = g.attributes.position!, index = g.index!.array;
  let long = 0;
  for (let i = 0; i < index.length; i += 3) { const y = [0, 1, 2].map((k) => p.getY(index[i + k]!)); if (Math.max(...y) - Math.min(...y) > 0.12) long++; }
  assert.ok(long > 150, `nur ${long} lange Dreiecke`);
  const depth = (n: number) => { const d = sculpt.drapery(post, around(n), () => 0.03), ridge = d(0, 0.5, 0.2), a = Math.PI / n, valley = d(Math.sin(a) * 0.2, 0.5, Math.cos(a) * 0.2); return valley - ridge; };
  assert.ok(Math.abs(depth(12) - 0.03) < 0.002);
  assert.ok(depth(80) < 0.008, `${depth(80)}`);
});
