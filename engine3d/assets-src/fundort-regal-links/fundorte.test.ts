import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Object3D, Raycaster, Vector3 } from "three";
import { buildAsset } from "../kit/export.ts";
import { createKit } from "../kit/index.ts";
import globe from "../professor-globus/index.ts";
import crate from "../professor-kiste/index.ts";
import shelf from "../professor-regal/index.ts";
import chair from "../professor-sessel/index.ts";
import carpet from "../professor-teppich/index.ts";
import { HOLE } from "../lagertuer/index.ts";
import { shell } from "../professorenzimmer-huelle/box.ts";
import { type Furniture, spot } from "./heaps.ts";

type Grey = { box: number[]; at: number[]; hotspot?: string };
const { assets } = JSON.parse(fs.readFileSync(new URL("../../kapitel1/world3d/professorenzimmer/base.json", import.meta.url), "utf8")) as { assets: { id: string; at: number[]; grey?: Grey[] }[] };
const greyOf = (id: string): Grey[] => assets.find((a) => a.id === id)!.grey!;
const ALL: readonly Furniture[] = ["regal", "sessel", "globus", "kiste", "teppich"];
/** Beschreibung und Zahlen einer GLB, die Seite aus den Namen genommen */
function halves(glb: Uint8Array): { json: string; bin: Buffer } {
  const data = Buffer.from(glb), long = data.readUInt32LE(12);
  return { json: data.subarray(20, 20 + long).toString("utf8").replaceAll(/links|rechts/g, "seite").trim(), bin: data.subarray(28 + long) };
}

for (const name of ALL) test(`FA-E-40: Professorenzimmer: Beide Fundorte (${name}) sind Punkt für Punkt dasselbe Netz und gleich gedreht`, async () => {
  const [a, b] = await Promise.all((["links", "rechts"] as const).map(async (side) => halves((await buildAsset(spot(name, side))).glb)));
  assert.equal(a.json, b.json);
  assert.ok(a.bin.length > 20000 && a.bin.equals(b.bin));
  const [left, right] = ["links", "rechts"].map((side) => assets.find((o) => o.id === `fundort-${name}-${side}`) as { rotationY?: number });
  assert.equal(left.rotationY ?? 0, right.rotationY ?? 0);
});
test("FA-E-40: Professorenzimmer: Der Klickkörper jedes Fundorts deckt seinen Graukasten und ist höchstens 6 cm größer", () => {
  for (const name of ALL) for (const side of ["links", "rechts"] as const) {
    const def = spot(name, side), [grey] = greyOf(def.id), body = shell(def, `hotspot:${grey.hotspot}`);
    for (const k of [0, 1, 2]) {
      const low = grey.at[k] - grey.box[k] / 2 - body.min[k], high = body.max[k] - grey.at[k] - grey.box[k] / 2;
      assert.ok(low >= -1e-6 && high >= -1e-6 && low + high <= 0.06, `${def.id}, Achse ${k}: ${low.toFixed(3)} und ${high.toFixed(3)} m`);
    }
  }
});
test("FA-E-40: Professorenzimmer: Jeder Haufen ist so breit wie sein Graukasten und ragt nicht aus dem Klickkörper", () => {
  for (const name of ALL) {
    const def = spot(name, "links"), [grey] = greyOf(def.id), seen = shell(def), body = shell(def, `hotspot:${grey.hotspot}`);
    for (const k of [0, 2]) assert.ok(seen.max[k] - seen.min[k] > grey.box[k] * 0.9, `${name}: ${(seen.max[k] - seen.min[k]).toFixed(2)} m breit`);
    for (const k of [0, 1, 2]) assert.ok(seen.min[k] >= body.min[k] - 0.012 && seen.max[k] <= body.max[k] + 0.012, `${name}, Achse ${k}`);
  }
});

const FURNITURE = [shelf, chair, globe, crate, carpet], placeOf = (id: string) => { const { at } = assets.find((a) => a.id === id)!; return new Vector3(at[0] / 200, 0, at[1] / 200); };
test("FA-E-40: Professorenzimmer: Jedes Möbel füllt seinen Graukasten und ragt höchstens 5 cm darüber hinaus", () => {
  for (const def of FURNITURE) {
    const grey = greyOf(def.id), seen = shell(def), wide = def.id === "professor-globus" || def.id === "professor-teppich" ? [1] : [0, 1, 2];
    for (const k of wide) {
      const low = Math.min(...grey.map((g) => g.at[k] - g.box[k] / 2)), high = Math.max(...grey.map((g) => g.at[k] + g.box[k] / 2));
      assert.ok(seen.min[k] > low - 0.05 && seen.max[k] < high + 0.05 && seen.max[k] - seen.min[k] > (high - low) * 0.85, `${def.id}, Achse ${k}: ${seen.min[k].toFixed(2)} bis ${seen.max[k].toFixed(2)}, grau ${low.toFixed(2)} bis ${high.toFixed(2)}`);
    }
  }
});
test("FA-E-40: Professorenzimmer: Aus der Standardkamera verdeckt kein Möbel einen Fundort oder das Schlüsselloch, und die Kiste nimmt keinem das Licht", () => {
  const room = new Object3D(), lamp = new Vector3(4.5, 4.4, -1.25), eye = new Vector3(4.5, 1.9, 10.3);
  for (const def of FURNITURE) { const o = def.build(createKit(def.id).kit) as Object3D; o.position.copy(placeOf(def.id)); room.add(o); }
  room.updateMatrixWorld(true);
  const ray = new Raycaster(), hits = (from: Vector3, to: Vector3) => { ray.set(from, to.clone().sub(from).normalize()); ray.far = from.distanceTo(to) - 0.02; return ray.intersectObject(room, true).length > 0; };
  assert.ok(!hits(eye, new Vector3(4.5 + HOLE[0], HOLE[1], HOLE[2])), "Schlüsselloch");
  for (const name of ALL) for (const side of ["links", "rechts"]) for (const x of [-0.13, 0, 0.13]) for (const z of [-0.12, 0.12]) {
    const p = placeOf(`fundort-${name}-${side}`).add(new Vector3(x, 0.05, z));
    assert.ok(!hits(eye, p), `${name} ${side} ist bei ${x} | ${z} verdeckt`);
    if (name !== "regal" && name !== "sessel") assert.ok(!hits(lamp, p), `${name} ${side} liegt bei ${x} | ${z} im Schatten eines Möbels`);
  }
});
