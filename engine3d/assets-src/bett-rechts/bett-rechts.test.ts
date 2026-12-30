import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, type BufferGeometry, Mesh, MeshBasicMaterial, type Object3D, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import bed from "./index.ts";
import { binding, quilt } from "./quilt.ts";
import { openBook, slipper } from "./things.ts";

type Base = { frame: { outline: [number, number][] }; assets: { id: string; at: [number, number] }[] };
const base = JSON.parse(fs.readFileSync(new URL("../../hauptspiel/world3d/zimmer/base.json", import.meta.url), "utf8")) as Base;
/** Ort im Raum in Metern: 200 Einheiten sind 1 m */
const place = (id: string) => { const [x, z] = base.assets.find((a) => a.id === id)!.at; return new Vector3(x / 200, 0, z / 200); };

test("FA-E-33: Reginas Bett steht frei vor der Seitenwand und berührt Vitas Nachttisch nicht", async () => {
  const size = new Box3().setFromObject(await bed.build(createKit("bett-rechts").kit), true).translate(place("bett-rechts"));
  assert.ok(size.max.x < Math.max(...base.frame.outline.map(([x]) => x)) / 200, `rechts ${size.max.x}`);
  assert.ok(size.min.x > place("nachttisch").x + 0.18, `links ${size.min.x}`);
  assert.ok(size.min.z >= -0.001, `Wand ${size.min.z}`);
});

test("FA-E-33: Die Hausschuhe stehen auf dem Boden", () => {
  const box = new Box3();
  for (const g of slipper(createKit("bett-rechts").kit, { at: [0, 0, 0], turn: 0 }, 1)) { g.computeBoundingBox(); box.union(g.boundingBox!); }
  assert.ok(Math.abs(box.min.y) < 0.004 && box.max.y < 0.09, `${box.min.y} bis ${box.max.y}`);
});

test("FA-E-33: In der Mulde, in der Regina sitzt, stößt die Matratze nicht durch die Steppdecke", async () => {
  const model = await bed.build(createKit("bett-rechts").kit), quilt = model.getObjectByName("pivot:steppdecke")!, ray = new Raycaster(), bare: string[] = [];
  model.updateMatrixWorld(true);
  const fixed = model.children.filter((node) => !node.name), top = (nodes: Object3D[], x: number, z: number) => { ray.set(new Vector3(x, 2, z), new Vector3(0, -1, 0)); return ray.intersectObjects(nodes)[0]?.point.y ?? -Infinity; };
  for (let x = -0.15; x < 0.4; x += 0.03) for (let z = 0.1; z < 0.42; z += 0.02) {
    const gap = top([quilt], x, z) - top(fixed, x, z);
    if (gap < 0.002) bare.push(`${x.toFixed(2)}/${z.toFixed(2)}: ${(gap * 1000).toFixed(1)} mm`);
  }
  assert.deepEqual(bare, []);
});

/** Punkte einer Form, für die `pick` zutrifft */
const points = (g: BufferGeometry, pick: (p: Vector3) => boolean) => Array.from({ length: g.attributes.position!.count }, (_, i) => new Vector3().fromBufferAttribute(g.attributes.position!, i)).filter(pick);

test("FA-E-33: Am Fußende stößt die Steppdecke nirgends durch den Samt, weder oben noch an der hängenden Seite", () => {
  const { kit } = createKit("bett-rechts"), velvet = binding(kit, -0.3, 0.77).map((g) => new Mesh(g, new MeshBasicMaterial())), ray = new Raycaster(), over: string[] = [];
  // Von oben und von vorn, nur auf der Mitte des Wulsts. Nicht dabei: der letzte Zentimeter an der Wand und die Unterkante am Saum.
  for (const [axis, down] of [["y", new Vector3(0, -1, 0)], ["z", new Vector3(0, 0, -1)]] as const) {
    const flat = (p: Vector3) => (axis === "y" ? p.z > -0.445 && p.z < 0.38 : p.y > 0.16 && p.y < 0.4);
    const rim = points(quilt(kit, -0.3, 0.77), (q) => q.x > 0.758 && q.x < 0.769 && flat(q));
    assert.ok(rim.length > 40, `${axis}: nur ${rim.length} Ecken der Decke unter dem Samt`);
    for (const p of rim) {
      ray.set(p.clone().addScaledVector(down, -1), down);
      const hit = ray.intersectObjects(velvet)[0];
      if (!hit || p[axis] > hit.point[axis]) over.push(`${axis} ${p.toArray().map((n) => n.toFixed(3))}: ${hit ? `${((p[axis] - hit.point[axis]) * 1000).toFixed(1)} mm` : "kein Samt"}`);
    }
  }
  assert.deepEqual(over, []);
});

test("FA-E-33: In Reginas Buch liegen die Zeilen auf ihrer Seite, keine läuft über den Falz oder versinkt im Papier", () => {
  const { paper, ink } = openBook(createKit("bett-rechts").kit, { at: [0, 0, 0], turn: 0 }), page = new Mesh(paper, new MeshBasicMaterial()), ray = new Raycaster();
  const all = points(ink, () => true), left = all.filter((p) => p.x < 0);
  assert.equal(left.length, all.length / 2, "beide Seiten haben gleich viele Zeilen");
  for (const { x, y, z } of all) {
    assert.ok(Math.abs(x) > 0.015 && Math.abs(x) < 0.12, `x ${x}`);
    ray.set(new Vector3(x, 1, z), new Vector3(0, -1, 0));
    const gap = y - ray.intersectObject(page)[0]!.point.y;
    assert.ok(gap > 0 && gap < 0.003, `${x.toFixed(3)}/${z.toFixed(3)}: ${(gap * 1000).toFixed(1)} mm`);
  }
});
