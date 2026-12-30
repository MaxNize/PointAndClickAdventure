// Der Ausgang ohne Graukästen: Kleinteile stehen niemandem im Weg, der Seitengang ist an der Hülle anzuklicken, der Dienstplan steckt nicht
// in den Steinen, und an der Fassade brennt genau ein Fenster.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, type Mesh, type Object3D, Vector3 } from "three";
import type { AssetDef } from "../kit/index.ts";
import { createKit } from "../kit/index.ts";
import roster from "../rampe-dienstplan/index.ts";
import { facade } from "../rampe-aussen/facade.ts";
import shell from "../rampe-huelle/index.ts";
import { loam } from "../rampe-huelle/ground.ts";
import { ROOM, RUTS, rutCentre } from "../rampe-huelle/plan.ts";
import { courses } from "../rampe-huelle/walls.ts";
import clutter from "./index.ts";

type Grey = { box: [number, number, number]; at: [number, number, number]; hotspot?: string };
type Placed = { id: string; at: [number, number]; elevation?: number; grey?: Grey[] };
const { assets } = JSON.parse(fs.readFileSync(new URL("../../kapitel3/world3d/rampe/base.json", import.meta.url), "utf8")) as { assets: Placed[] };
const placed = (id: string) => assets.find((a) => a.id === id)!;
/** Baut ein Asset an seinem Platz im Raum, 200 Pixel je Meter */
async function stand(asset: AssetDef): Promise<Object3D> {
  const root = await asset.build(createKit(asset.id).kit), { at, elevation = 0 } = placed(asset.id);
  root.position.set(at[0] / 200, elevation, at[1] / 200);
  root.updateMatrixWorld(true);
  return root;
}
const bodies = (root: Object3D, id: string): Object3D[] => { const list: Object3D[] = []; root.traverse((o) => { if (o.name === `hotspot:${id}`) list.push(o); }); return list; };
/** Ecken aller sichtbaren Netze im Raum */
function corners(root: Object3D): Vector3[] {
  const list: Vector3[] = [];
  root.traverse((o) => { const at = (o as Mesh).isMesh && !o.name.startsWith("hotspot:") ? (o as Mesh).geometry.attributes.position : undefined; for (let i = 0; at && i < at.count; i++) list.push(new Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld)); });
  return list;
}

test("FA-E-32: Ausgang: Kleinteile lassen den begehbaren Streifen bis 2,1 m Höhe frei", async () => {
  const all = corners(await stand(clutter)), inWay = all.filter(({ x, y, z }) => x > 0.8 && x < 6.3 && z > 1.1 && z < 4.4 && y < 2.1);
  assert.ok(all.length > 5000);
  assert.deepEqual(inWay.slice(0, 3), []);
});

test("FA-E-52: Ausgang: Seitengang und Dienstplan haben genau einen Klickkörper, dort, wo ihr Graukasten steht", async () => {
  for (const [asset, id] of [[shell, "hotspot-gang"], [roster, "hotspot-dienstplan"]] as const) {
    const root = await stand(asset), found = bodies(root, id), grey = placed(asset.id).grey!.filter((g) => g.hotspot === id);
    assert.deepEqual([found.length, grey.length], [1, 1], id);
    const box = new Box3().setFromObject(found[0]!), middle = new Vector3(...grey[0]!.at).add(root.position);
    assert.ok(box.getCenter(new Vector3()).distanceTo(middle) < 0.02, `${id} liegt neben seinem Kasten`);
    assert.ok(Math.abs(box.max.x - box.min.x - grey[0]!.box[0]) < 0.01, `${id} ist anders breit`);
  }
});

test("FA-E-32: Ausgang: Der Dienstplan hängt vor den Steinen der Torwand", async () => {
  const stones = courses(createKit("wand").kit, { from: 0, to: ROOM.w, high: ROOM.h, seed: "torwand" }).map((g) => new Box3().setFromArray(g.attributes.position!.array)).filter((b) => b.max.x > 3.3 && b.min.x < 3.7);
  const wall = Math.max(...stones.map((b) => b.max.z)), back = Math.min(...corners(await stand(roster)).map((p) => p.z));
  assert.ok(stones.length > 5 && wall > 0);
  assert.ok(back > wall, `Rücken bei ${back.toFixed(3)} m, Steine bis ${wall.toFixed(3)} m`);
  assert.ok(back < 0.06, "er schwebt");
});

test("FA-E-32: Ausgang: Quer durch jede Fahrspur liegen mindestens sechs Spalten des Bodens", () => {
  const at = loam(createKit("lehm").kit).attributes.position!, z0 = 3, near: number[] = [];
  for (let i = 0; i < at.count; i++) if (Math.abs(at.getZ(i) - z0) < 0.09) near.push(at.getX(i));
  for (const side of [-1, 1]) {
    const middle = rutCentre(z0) + (side * RUTS.gauge) / 2, inside = new Set(near.filter((x) => Math.abs(x - middle) < RUTS.wide).map((x) => Math.round(x * 100)));
    assert.ok(inside.size >= 6, `nur ${inside.size} Spalten`);
  }
});

test("FA-E-32: Ausgang: An der Fassade brennt genau ein Fenster, alle anderen sind dunkel oder zugemauert", () => {
  const { lit, dark } = facade(createKit("fassade").kit);
  assert.deepEqual([lit.length, dark.length], [1, 9]);
});
