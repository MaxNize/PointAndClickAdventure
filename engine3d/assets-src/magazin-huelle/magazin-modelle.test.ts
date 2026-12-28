// Regale im Magazin: Sie stehen, wo der Raum sie erwartet, keins fällt auf, und was darauf liegt, wirft seinen Umriss an die Rückwand.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Box3, type Mesh, type Object3D } from "three";
import { createKit } from "../kit/index.ts";
import { triangles } from "../kit/solid.ts";
import { cityOf as thingsOn, type Piece } from "../magazin-stadt/skyline.ts";
import { ROOM, SHELVES, type Shelf, TOP_LIMIT } from "./measures.ts";
import { loadOf, shelfOf } from "./shelf.ts";

type Grey = { box: [number, number, number]; at: [number, number, number]; hotspot?: string };
const read = (path: string) => JSON.parse(readFileSync(new URL(`../../kapitel1/world3d/magazin/${path}`, import.meta.url), "utf8"));
const placed = (read("base.json").assets as { id: string; at: [number, number]; rotationY?: number; grey?: Grey[] }[]), assetOf = (s: Shelf) => placed.find((a) => a.id === `magazin-regal-${s.id}`)!;
const built = new Map(await Promise.all(SHELVES.map(async (s): Promise<[string, Object3D]> => [s.id, await shelfOf(s.id).build(createKit(`magazin-regal-${s.id}`).kit)])));
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const even = (name: string, list: number[], off = 0.1) => list.forEach((v, i) => assert.ok(Math.abs(v / mean(list) - 1) <= off, `${name}, Platz ${i + 1}: ${v.toFixed(2)} statt rund ${mean(list).toFixed(2)}`));
const topOf = (p: Piece) => p.at[1] + (p.kind === "box" ? p.size[1] / 2 : p.kind === "ball" ? p.r : p.h);
/** Nur was Schatten wirft */
const cityOf = (s: Shelf) => thingsOn(s).filter((p) => p.only !== "seen");
const ROWS = [SHELVES.slice(0, 6), SHELVES.slice(6)];

test("FA-E-40 Jedes Regal steht wie in base.json, sein Klickkörper deckt den Graukasten und ist höchstens 6 cm größer", () => {
  for (const s of SHELVES) {
    const { at, rotationY, grey } = assetOf(s), hot = new Box3().setFromObject(built.get(s.id)!.children.find((o) => o.name.startsWith("hotspot:"))!), old = new Box3();
    assert.deepEqual([at[0] / 200, at[1] / 200, rotationY], [...s.at, s.turn], s.id);
    for (const g of grey!.filter((one) => one.hotspot)) for (const k of [-1, 1]) old.expandByPoint(hot.min.clone().set(g.at[0] + (k * g.box[0]) / 2, g.at[1] + (k * g.box[1]) / 2, g.at[2] + (k * g.box[2]) / 2));
    assert.ok(hot.containsBox(old), `${s.id}: Klickkörper kleiner als der Graukasten`);
    assert.ok(old.expandByScalar(0.06).containsBox(hot), `${s.id}: Klickkörper zu groß`);
  }
});

test("FA-E-40 Kein Regal fällt auf: gleich voll, gleich viel darauf, gleich hoch beladen", () => {
  even("Bücher je Meter", SHELVES.map((s) => loadOf(createKit(`magazin-regal-${s.id}`).kit, s).flat().length / (s.wide - 0.12)));
  for (const row of ROWS) {
    even("Höhe obenauf", row.map((s) => Math.max(...cityOf(s).map(topOf)) - 2.35));
    even("Dinge obenauf", row.map((s) => thingsOn(s).length), 0.2);
  }
});

test("FA-E-34 Vom Hauptweg aus steht jeder Umriss frei auf der Rückwand, unter Decke und Balken", () => {
  // In der Hand liegt der Stein auf 1,05 m, die Lampe um `up` höher. Vita geht den Hauptweg bei z = 5.
  const lamp = { y: 1.05 + (read("lights.json").lights.strahl.carried.up as number), z: 5 };
  for (const s of SHELVES) {
    const high = Math.max(...cityOf(s).map((p) => lamp.y + ((topOf(p) - lamp.y) * lamp.z) / (lamp.z - p.at[2])));
    assert.ok(high > 2.9 && high < TOP_LIMIT, `${s.id}: Schatten reicht bis ${high.toFixed(2)} m`);
  }
  assert.ok(TOP_LIMIT < ROOM.h);
});

test("FA-E-34 Von der Hülle wirft nur die dichte Haut mit Decke und Türrahmen Schatten", async () => {
  const { default: shell } = await import("./index.ts"), casts: string[] = [];
  let count = 0;
  (await shell.build(createKit("magazin-huelle").kit)).traverse((o) => { const mesh = o as Mesh; if (mesh.isMesh && mesh.userData.castShadow !== false) { casts.push((mesh.material as { name: string }).name); count += triangles(mesh.geometry); } });
  assert.deepEqual(casts, ["mat:holz-dunkel", "mat:stein"]);
  assert.ok(count < 10000, `${count} Dreiecke in der Schattenkarte`);
});

test("FA-E-34 Schatten wirft je Regal nur ein grober Körper und was obenauf liegt", () => {
  for (const [id, root] of built) {
    let count = 0;
    root.traverse((o) => { const mesh = o as Mesh; if (mesh.isMesh && !o.name.startsWith("hotspot:") && mesh.userData.castShadow !== false) count += triangles(mesh.geometry); });
    assert.ok(count > 0 && count < 500, `${id}: ${count} Dreiecke in der Schattenkarte`);
  }
});
