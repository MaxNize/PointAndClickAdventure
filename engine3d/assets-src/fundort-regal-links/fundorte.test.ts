import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { type Material, type Mesh, Object3D, Raycaster, Vector3 } from "three";
import { buildAsset } from "../kit/export.ts";
import { createKit } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import globe from "../professor-globus/index.ts";
import crate from "../professor-kiste/index.ts";
import shelf from "../professor-regal/index.ts";
import chair from "../professor-sessel/index.ts";
import carpet from "../professor-teppich/index.ts";
import bench, { TOP } from "../professor-werktisch/index.ts";
import { HOLE } from "../lagertuer/index.ts";
import { shell } from "../professorenzimmer-huelle/box.ts";
import { type Furniture, spot } from "./heaps.ts";

type Grey = { box: number[]; at: number[]; hotspot?: string; part?: string };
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
  for (const def of [...FURNITURE, bench]) { const o = def.build(createKit(def.id).kit) as Object3D; o.position.copy(placeOf(def.id)); room.add(o); }
  room.updateMatrixWorld(true);
  const ray = new Raycaster(), hits = (from: Vector3, to: Vector3) => { ray.set(from, to.clone().sub(from).normalize()); ray.far = from.distanceTo(to) - 0.02; return ray.intersectObject(room, true).length > 0; };
  assert.ok(!hits(eye, new Vector3(4.5 + HOLE[0], HOLE[1], HOLE[2])), "Schlüsselloch");
  for (const name of ALL) for (const side of ["links", "rechts"]) for (const x of [-0.13, 0, 0.13]) for (const z of [-0.12, 0.12]) {
    const p = placeOf(`fundort-${name}-${side}`).add(new Vector3(x, 0.05, z));
    assert.ok(!hits(eye, p), `${name} ${side} ist bei ${x} | ${z} verdeckt`);
    if (name !== "regal" && name !== "sessel") assert.ok(!hits(lamp, p), `${name} ${side} liegt bei ${x} | ${z} im Schatten eines Möbels`);
  }
});
test("FA-E-40: Professorenzimmer: Der Werktisch bleibt so breit wie sein Graukasten, sein Klickkörper wächst seitlich höchstens 6 cm, und vor dem Schlüsselloch steht nichts Hohes", () => {
  const [plate] = greyOf(bench.id), seen = shell(bench), body = shell(bench, `hotspot:${plate.hotspot}`);
  for (const k of [0, 2]) assert.ok(seen.min[k] > -plate.box[k] / 2 - (k ? 0.07 : 0.02) && seen.max[k] < plate.box[k] / 2 + (k ? 0.07 : 0.02), `Achse ${k}: ${seen.min[k].toFixed(3)} bis ${seen.max[k].toFixed(3)}`);
  for (const k of [0, 1, 2]) {
    const low = plate.at[k] - plate.box[k] / 2 - body.min[k], high = body.max[k] - plate.at[k] - plate.box[k] / 2;
    assert.ok(low >= -1e-6 && high >= -1e-6 && (k === 1 ? low : low + high) <= 0.06, `Klickkörper, Achse ${k}: ${low.toFixed(3)} und ${high.toFixed(3)} m`);
  }
  const o = bench.build(createKit(bench.id).kit) as Object3D, at = new Vector3(); let top = 0;
  o.updateMatrixWorld(true);
  o.traverse((m) => { const p = (m as Mesh).geometry?.attributes.position; for (let i = 0; p && i < p.count; i++) { at.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (at.x > 0.05 && at.x < 0.45) top = Math.max(top, at.y); } });
  assert.ok(top > TOP && top < TOP + 0.4, `höchster Punkt ${top.toFixed(2)}`);
});
const potOf = (kit: Kit): Object3D => { const all = bench.build(kit) as Object3D; let found = all; all.traverse((m) => { if (((m as Mesh).material as Material | undefined)?.name === "mat:leuchten-orange") found = m.parent!; }); return found; };
test("FA-E-40: Professorenzimmer: Der Klickkörper des Werktischs reicht über dem Leimtopf 1 bis 5 cm über den Pinsel, sonst liegt er flach auf der Platte", () => {
  const o = bench.build(createKit(bench.id).kit) as Object3D, click = o.getObjectByName("hotspot:hotspot-werktisch")!, pot = shell({ ...bench, build: potOf }), ray = new Raycaster(); o.updateMatrixWorld(true);
  const top = (x: number, z: number) => { ray.set(new Vector3(x, 2, z), new Vector3(0, -1, 0)); return ray.intersectObject(click, true)[0]?.point.y ?? 0; };
  for (const x of [pot.min[0], pot.max[0]]) for (const z of [pot.min[2], pot.max[2]]) { const over = top(x, z) - pot.max[1]; assert.ok(over > 0.01 && over < 0.05, `über dem Topf ${over.toFixed(3)} m`); }
  for (const [x, z] of [[0.1, 0], [0.37, -0.15], [-0.36, 0.25], [0, -0.2], [-0.47, -0.1]] as const) assert.ok(top(x, z) < TOP + 0.03, `bei ${x} | ${z} zu hoch`);
});
test("FA-E-40: Professorenzimmer: Auf dem Werktisch leuchtet nur der Leim im Topf, der krumme Schlüssel liegt an der Stelle seines Graukastens", () => {
  const o = bench.build(createKit(bench.id).kit) as Object3D, glowing: string[] = []; o.updateMatrixWorld(true);
  o.traverse((m) => { const { material } = m as Mesh; if (material && (material as Material).name.includes("leuchten")) glowing.push((material as Material).name); });
  assert.deepEqual(glowing, ["mat:leuchten-orange"]);
  const key = greyOf(bench.id).find((g) => g.part === "schluessel-krumm")!, seen = shell(bench, "part:schluessel-krumm"), long = Math.hypot(seen.max[0] - seen.min[0], seen.max[2] - seen.min[2]);
  for (const k of [0, 2]) assert.ok(Math.abs((seen.min[k] + seen.max[k]) / 2 - key.at[k]) < 0.03, `Achse ${k}`);
  assert.ok(long > 0.27 && long < 0.36 && seen.min[1] >= TOP, `${long.toFixed(2)} m lang, unten ${seen.min[1].toFixed(3)}`);
});
