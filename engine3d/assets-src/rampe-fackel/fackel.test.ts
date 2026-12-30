// Fackel am Ausgang: Wer sie anklickt, trifft nur Korb und Flamme, und ihr Licht kommt von dort, wo man sie brennen sieht.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import torch from "./index.ts";

type V3 = [number, number, number];
const read = (file: string) => JSON.parse(fs.readFileSync(new URL(`../../kapitel3/world3d/rampe/${file}`, import.meta.url), "utf8"));
const seat = (read("base.json").assets as { id: string; at: [number, number]; elevation?: number }[]).find((a) => a.id === "rampe-fackel")!;
/** Pixel des Raums, 200 je Meter */
const origin = new Vector3(seat.at[0] / 200, seat.elevation ?? 0, seat.at[1] / 200);
const root = await torch.build(createKit("rampe-fackel").kit), named = (name: string): Object3D[] => { const list: Object3D[] = []; root.traverse((o) => { if (o.name === name || o.userData.name === name) list.push(o); }); return list; };
root.updateMatrixWorld(true);

test("FA-E-52: Fackel am Ausgang: genau ein Klickkörper, er beginnt erst über Vitas Kopf", () => {
  const bodies = named("hotspot:hotspot-fackel");
  assert.equal(bodies.length, 1);
  const box = new Box3().setFromObject(bodies[0]!).translate(origin), flame = new Box3().setFromObject(named("part:wandfackel-flamme")[0]!).translate(origin);
  assert.ok(box.min.y > 1.75, `Unterkante bei ${box.min.y.toFixed(2)} m`);
  assert.ok(box.containsBox(flame), "die Flamme ragt heraus");
});

test("FA-E-55: Fackel am Ausgang: Beide Lampen stehen an der Flamme", () => {
  const at = named("light:wandfackel")[0]!.getWorldPosition(new Vector3()).add(origin), { lights } = read("lights.json") as { lights: Record<string, { position: V3 }> };
  for (const name of ["fackel", "fackelschein"]) { const off = new Vector3(...lights[name]!.position).distanceTo(at); assert.ok(off < 0.15, `${name} ist ${off.toFixed(2)} m daneben`); }
});

test("FA-E-55: Ausgang: Im Blick von draußen ist der Fackelschein aus, ohne Schatten träfe er die Fassade durch die Wand", () => {
  type Scene = { marks?: Record<string, number>; shots: { path: { position: V3 }[] }[] };
  const { scenes } = read("szenen.json") as { scenes: Record<string, Scene> }, { signals } = read("licht.json") as { signals: Record<string, { when: { not?: { any: { flag: string }[] } }; drives: { light?: string }[] }> };
  const outside = Object.entries(scenes).filter(([, s]) => s.shots.some((shot) => shot.path.some((p) => p.position[2] < 0))), off = Object.values(signals).filter((s) => s.drives.some((d) => d.light === "fackelschein"));
  assert.equal(off.length, 1);
  assert.ok(outside.length > 0 && outside.every(([, s]) => s.marks?.aussen === 0));
  assert.deepEqual(off[0]!.when.not?.any.map((c) => c.flag).sort(), outside.map(([id]) => `szene.${id}.aussen`).sort());
});
