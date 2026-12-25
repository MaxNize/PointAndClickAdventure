import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, Vector3 } from "three";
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
