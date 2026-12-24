import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Mesh } from "three";
import { createKit } from "../kit/index.ts";
import wandregale, { LEFT, RIGHT, TOP } from "./index.ts";

// Nachbarn an der Rückwand in Metern (grundriss.json): [x von, x bis, y von, y bis, Tiefe]
const NEIGHBOURS = { werkzeugwand: [3.06, 4.73, 0.88, 1.84, 0.08], schild: [4.5, 5.1, 1.98, 2.36, 0.05], fensterbank: [3.4, 6.2, 2.34, 2.45, 0.28], bauplan: [2.83, 3.5, 2.84, 3.38, 0.03], zahnrad: [1.87, 2.83, 2.58, 3.54, 0.22] } as const;

test("FA-E-32: wandregale: hängt an der Wand, bleibt in seinen Maßen und berührt keinen Nachbarn", async () => {
  const root = await wandregale.build(createKit(wandregale.id).kit), points: [number, number, number][] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (!(o instanceof Mesh)) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) points.push([p.getX(i), p.getY(i), p.getZ(i)]); });
  const box = new Box3().setFromObject(root);
  assert.ok(box.min.z >= -0.0005 && box.min.z < 0.004, `Wandabstand ${box.min.z}`);
  for (const [name, [x0, x1, y0, y1, d]] of Object.entries(NEIGHBOURS)) assert.ok(!points.some(([x, y, z]) => x > x0 - 0.005 && x < x1 + 0.005 && y > y0 - 0.005 && y < y1 + 0.005 && z < d), `steckt in ${name}`);
  for (const shelf of [LEFT, RIGHT]) assert.ok(points.some(([x, y]) => x > shelf.from && x < shelf.to && y > TOP + 0.1), "Regal ist leer");
});
