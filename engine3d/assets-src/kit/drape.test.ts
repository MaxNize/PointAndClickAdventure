// Stiller Stoff: Falten durchdringen sich nicht, Zutaten zeigen nach außen, geteilte Kanten behalten ihre Gelenke.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3, type BufferGeometry } from "three";
import { strand } from "./cloth.ts";
import type { DrapeSpec } from "./drape.ts";
import { crossings, plain, slices } from "./drapeSlices.ts";
import { createKit } from "./index.ts";
import { refine } from "./refine.ts";
import { volume, weld, type V3 } from "./solid.ts";

const { kit } = createKit("stoff-test");

test("FA-E-32: Stiller Stoff: gebunden, gerafft und gespiegelt ohne Durchdringung", () => {
  for (const spec of [{ fixed: 1.1, lead: 0, top: 2.6, folds: 8, tie: { y: 1.15, width: 0.34, below: 0.7 } }, { fixed: 0, lead: 2, top: 3, open: 1 }, { fixed: 0, lead: 2, top: 3, open: 0.5, puddle: 0 }] as DrapeSpec[]) {
    const [[a], [b]] = kit.drape({ ...spec, ...plain }), p = new Vector3(), count = a.attributes.position.count;
    slices((v) => (v < count ? p.fromBufferAttribute(a.attributes.position, v) : p.fromBufferAttribute(b.attributes.position, v - count)), spec, count).forEach((line, i) => assert.equal(crossings(line), 0, `Schnitt ${i}`));
  }
});

test("FA-E-32: Kordel, Fransen und Quaste zeigen nach außen, Kordel ist geschlossen", () => {
  const open = (g: BufferGeometry) => { const { ids, count } = weld(g.attributes.position.array), index = g.index!.array, seen = new Set<number>(); for (let i = 0; i < index.length; i++) seen.add(ids[index[i]] * count + ids[index[i % 3 === 2 ? i - 2 : i + 1]]); return [...seen].filter((k) => !seen.has((k % count) * count + Math.floor(k / count))).length; };
  assert.equal(open(kit.cord([[0, 0, 0], [0.1, 0.05, 0], [0.2, 0, 0.05]])), 0);
  assert.equal(open(kit.cord([[0, 0, 0], [0.1, 0.1, 0], [0.2, 0, 0]], { closed: true })), 0);
  for (const edge of [[[0, 0, 0], [1, 0, 0]], [[1, 0, 0], [0, 0, 0]]] as const) {
    const g = kit.fringe(edge, { length: 0.1, width: 0.02 }), n = g.attributes.normal, p = g.attributes.position;
    let front = 0;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.005) { front++; assert.ok(n.getZ(i) > 0); }
    assert.ok(front > 0);
  }
});

test("FA-E-32: Kanten teilen: Der neue Punkt behält gültige Gelenke, statt ihre Nummern zu mitteln", () => {
  const rig = kit.rig({ joints: { root: { at: [0, 0, 0] }, a: { at: [0, 0, 0], parent: "root" }, b: { at: [0, 0, 0], parent: "root" }, c: { at: [1, 0, 0], parent: "root" } } });
  const g = refine(rig.attach(kit.bevelBox(1, 0.1, 0.1, { bevel: 0 }), (p) => (p.x < 0 ? "a" : "c")), 0.6), { skinIndex, skinWeight } = g.attributes;
  assert.ok(g.index!.count > 36);
  for (let i = 0; i < skinIndex.count; i++) for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > 0) assert.ok([1, 3].includes(skinIndex.getComponent(i, k)));
});

test("FA-E-32: Strähnen zeigen nach außen, egal wohin sie laufen und schauen", () => {
  const ways: V3[][] = [[[0, 1, 0], [0, 0, 0]], [[0, 0, 0], [0, 1, 0]], [[0, 0, 0], [0.3, 0.1, 0], [0.5, -0.3, 0.2]]];
  for (const points of ways) for (const face of [[0, 0, 1], [0, 0.2, -1]] as V3[]) {
    const g = strand(points, { width: 0.1, face });
    assert.ok(volume(g.attributes.position.array, g.index!.array) > 0, `${JSON.stringify(points)} nach ${face}`);
  }
});
