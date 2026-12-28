// Schilder, Lampen und Kleinteile im Magazin: Kein Gang wird bevorzugt, jedes Klickziel deckt seinen Graukasten, der Stein ist ohne
// seine Lampe stumpf.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Box3, type Mesh, type Object3D, Vector3 } from "three";
import signA from "../gangschild-a/index.ts";
import { type Letter, letter, TALL } from "../gangschild-a/letters.ts";
import signG from "../gangschild-g/index.ts";
import signH from "../gangschild-h/index.ts";
import { createKit } from "../kit/index.ts";
import { triangles } from "../kit/solid.ts";
import type { AssetDef } from "../kit/types.ts";
import stone from "../leuchtstein-hand/index.ts";
import lampOne from "../magazin-lampe-1/index.ts";
import lampTwo from "../magazin-lampe-2/index.ts";
import things, { SPOTS } from "./index.ts";

type Grey = { box: [number, number, number]; at: [number, number, number]; hotspot?: string };
const read = (path: string) => JSON.parse(readFileSync(new URL(`../../kapitel1/world3d/magazin/${path}.json`, import.meta.url), "utf8"));
const placed = read("base").assets as { id: string; at: [number, number]; grey?: Grey[] }[], SIGNS = [signA, signH, signG];
const build = (asset: AssetDef): Promise<Object3D> | Object3D => asset.build(createKit(asset.id).kit) as Object3D;
const meshes = (root: Object3D): Mesh[] => { const out: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh && !o.name.startsWith("hotspot:")) out.push(o as Mesh); }); return out; };
const count = (root: Object3D): number => meshes(root).reduce((n, m) => n + triangles(m.geometry), 0);
const named = (root: Object3D, name: string): Object3D | undefined => { let hit: Object3D | undefined; root.traverse((o) => { if (o.name === name) hit = o; }); return hit; };
const boxOf = (o: Object3D): Box3 => { let top = o; while (top.parent) top = top.parent; top.updateMatrixWorld(true); return new Box3().setFromObject(o); };

test("FA-E-40 Schilder und Lampen: Jeder Klickkörper deckt seinen Graukasten", async () => {
  for (const asset of [...SIGNS, lampOne, lampTwo]) {
    const grey = placed.find((a) => a.id === asset.id)!.grey!.find((g) => g.hotspot)!, hot = boxOf(named(await build(asset), `hotspot:${grey.hotspot}`)!);
    const old = new Box3().setFromCenterAndSize(new Vector3(...grey.at), new Vector3(...grey.box));
    assert.ok(hot.containsBox(old), `${asset.id}: Klickkörper kleiner als der Graukasten`);
  }
});

test("FA-E-40 Kein Gangschild fällt auf: gleich große Buchstaben, gleich viel Farbe, gleiche Tafel", async () => {
  const areas: number[] = [];
  for (const name of ["a", "h", "g"] as Letter[]) {
    const g = letter(createKit(`gangschild-${name}`).kit, name), size = new Box3().setFromBufferAttribute(g.attributes.position as never).getSize(new Vector3());
    assert.ok(Math.abs(size.y - TALL) < 0.01, `${name}: ${size.y.toFixed(3)} m hoch`);
    let area = 0;
    const p = (i: number) => new Vector3().fromBufferAttribute(g.attributes.position!, g.index!.getX(i));
    for (let i = 0; i < g.index!.count; i += 3) area += p(i + 1).sub(p(i)).cross(p(i + 2).sub(p(i))).z > 0 ? p(i + 1).sub(p(i)).cross(p(i + 2).sub(p(i))).length() / 2 : 0;
    areas.push(area);
  }
  const mean = areas.reduce((a, b) => a + b, 0) / 3;
  for (const [i, area] of areas.entries()) assert.ok(Math.abs(area / mean - 1) < 0.25, `Buchstabe ${i + 1}: ${(area * 1e4).toFixed(0)} cm² statt rund ${(mean * 1e4).toFixed(0)}`);
});

test("FA-E-40 Was der Hausmeister liegen lässt, steht genau zwischen zwei Gängen und frei vom Hauptweg", () => {
  const aisles = placed.filter((a) => a.id.startsWith("gangschild-")).map((a) => a.at[0] / 200);
  for (const [name, { at: [x, , z] }] of Object.entries(SPOTS)) {
    const [one, two] = aisles.map((a) => Math.abs(a - x)).sort((a, b) => a - b);
    assert.ok(two! - one! < 0.4, `${name}: ${one!.toFixed(2)} m zum einen Gang, ${two!.toFixed(2)} m zum nächsten`);
    assert.ok(z < 4.45, `${name} steht im Hauptweg`);
  }
});

test("FA-E-40 Schilder, Lampen und Kleinteile haben zusammen höchstens 45.000 Dreiecke", async () => {
  let sum = 0;
  for (const asset of [...SIGNS, lampOne, lampTwo, things]) sum += count(await build(asset));
  assert.ok(sum <= 45000, `${sum} Dreiecke`);
});

test("FA-E-34 Der Stein in Vitas Hand leuchtet nur durch seine Lampe, sonst bleibt ein Rest Grün", async () => {
  const glow = meshes(await build(stone)).filter((m) => (m.material as { name: string }).name.includes("leuchten")), { steinlicht } = read("lights").lights;
  assert.ok(glow.length === 1 && glow[0]!.userData.glow > 0 && glow[0]!.userData.glow <= 0.5, "Rest Grün");
  assert.equal(steinlicht.carried.give, "leuchtstein");
  const top = boxOf(await build(stone)).max.y;
  assert.ok(steinlicht.carried.up > top && !steinlicht.carried.ahead, "Die Lampe steht über der Spitze, sonst liegt eine Seite im Dunkeln");
  assert.ok((read("szenen").signals["stein-leuchtet"].drives as { light: string }[]).some((d) => d.light === "steinlicht"));
});
