import assert from "node:assert/strict";
import test from "node:test";
import { DirectionalLight, PointLight, Scene, type PassNode } from "three/webgpu";
import { anisotropy, coarseness } from "../materials/filter.ts";
import { occlusion, refraction, sheenOn } from "../materials/switches.ts";
import type { Quality } from "../render/quality.ts";
import { applyGraphics, createCalm } from "./graphicsControl.ts";
import { createGraphicsStore } from "./graphicsStore.ts";

test("FA-E-38: Der Umbau wartet auf Fahrt, Zwischensequenz und eine halbe Sekunde nach jedem Schnitt", () => {
  const transit = { active: false }, camera = { userData: {} as Record<string, unknown> }, cutscenes: unknown[] = [];
  let time = 0;
  const calm = createCalm({ runtime: { state: { cutscenes } } as never, transit, camera, now: () => time });
  assert.equal(calm(), true);
  transit.active = true;
  assert.equal(calm(), false);
  transit.active = false;
  cutscenes.push(1);
  assert.equal(calm(), false);
  cutscenes.pop();
  camera.userData.shot = "dialog";
  assert.equal(calm(), false);
  time = 499;
  assert.equal(calm(), false);
  time = 500;
  assert.equal(calm(), true, "Mitten im Gespräch ist Ruhe");
});

test("FA-E-38: Jede Einstellung landet an ihrer Stelle, und nur dort", () => {
  const scene = new Scene(), sun = new DirectionalLight(), graphics = createGraphicsStore(), applied: Quality[] = [];
  let resized = 0;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun, new PointLight());
  applyGraphics({ graphics, lamps: scene, resize: () => { resized++; }, pipeline: { scenePass: {} as PassNode, apply: async (q) => { applied.push(q); return true; } } });
  graphics.change({ shadows: "niedrig" });
  assert.deepEqual([sun.shadow.mapSize.x, sun.shadow.mapSize.y, resized], [1024, 1024, 0]);
  graphics.change({ preset: "hoch" });
  assert.equal(sun.shadow.mapSize.x, 2048);
  graphics.change({ output: "720p" });
  assert.equal(resized, 1);
  graphics.change({ upscale: "native" });
  assert.equal(applied.at(-1)!.renderScale, 1);
  assert.equal(anisotropy.value, 8);
  graphics.change({ anisotropy: 2 });
  assert.equal(anisotropy.value, 2);
  assert.equal(coarseness.value, 1, "Hoch liest die Muster wie gemalt");
  graphics.change({ surface: "mittel" });
  assert.equal(coarseness.value, 2);
  graphics.change({ surface: "hoch" });
  assert.equal(coarseness.value, 1);
  // Glas und Samt: in Hoch an, in Niedrig aus, einzeln schaltbar
  assert.deepEqual([refraction.value, sheenOn()], [1, true]);
  graphics.change({ glass: false });
  assert.deepEqual([refraction.value, sheenOn()], [0, true]);
  graphics.change({ preset: "niedrig" });
  assert.deepEqual([refraction.value, sheenOn()], [0, false]);
  assert.equal(occlusion.on, false);
  graphics.change({ preset: "hoch" });
  assert.deepEqual([refraction.value, sheenOn()], [1, true]);
});

test("FA-E-38: Erst wenn der neue Hauptpass gilt, sind die Aufbauten des alten wertlos", async () => {
  const graphics = createGraphicsStore(), [one, two] = [{} as PassNode, {} as PassNode];
  let next = one, cleared = 0;
  const pipeline = { scenePass: one, apply: async () => { await Promise.resolve(); pipeline.scenePass = next; return true; } };
  applyGraphics({ graphics, lamps: new Scene(), resize() {}, pipeline, newPass: () => { cleared++; } });
  const settled = () => new Promise((go) => setTimeout(go, 0));
  graphics.change({ shadows: "niedrig" }); await settled();
  assert.equal(cleared, 0, "derselbe Durchgang");
  next = two;
  graphics.change({ shadows: "hoch" });
  assert.equal(cleared, 0, "der alte zeichnet noch");
  await settled();
  assert.equal(cleared, 1);
  graphics.change({ shadows: "niedrig" }); await settled();
  assert.equal(cleared, 1);
});

test("FA-E-38: Lampen eines Raums, der später kommt, nehmen die eingestellte Schattenstufe an, auch wenn dieselbe Lampe wiederkommt", () => {
  const scene = new Scene(), graphics = createGraphicsStore(), lamp = (size: number) => { const l = new DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(size, size); return l; };
  const first = lamp(2048), late = lamp(1024);
  scene.add(first);
  const { newLamps } = applyGraphics({ graphics, lamps: scene, resize() {}, pipeline: { scenePass: {} as PassNode, apply: async () => true } });
  graphics.change({ shadows: "niedrig" });
  scene.add(late); newLamps();
  assert.deepEqual([first.shadow.mapSize.x, late.shadow.mapSize.x], [1024, 512]);
  newLamps();
  assert.equal(late.shadow.mapSize.x, 512, "nicht noch einmal kleiner");
  scene.remove(late);
  graphics.change({ shadows: "hoch" });
  scene.add(late); newLamps();
  assert.deepEqual([first.shadow.mapSize.x, late.shadow.mapSize.x], [2048, 1024]);
});
