import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, type Object3D, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import bed from "./index.ts";
import { slipper } from "./things.ts";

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
