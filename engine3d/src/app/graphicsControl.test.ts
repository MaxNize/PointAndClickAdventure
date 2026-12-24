import assert from "node:assert/strict";
import test from "node:test";
import { DirectionalLight, PointLight, Scene } from "three/webgpu";
import { anisotropy } from "../materials/filter.ts";
import { refraction, sheenOn } from "../materials/switches.ts";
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
  applyGraphics({ graphics, lamps: scene, resize: () => { resized++; }, pipeline: { apply: async (q) => { applied.push(q); return true; } } });
  graphics.change({ shadows: "mittel" });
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
  // Glas und Samt: in Hoch an, in Mittel aus, einzeln schaltbar
  assert.deepEqual([refraction.value, sheenOn()], [1, true]);
  graphics.change({ glass: false });
  assert.deepEqual([refraction.value, sheenOn()], [0, true]);
  graphics.change({ preset: "mittel" });
  assert.deepEqual([refraction.value, sheenOn()], [0, false]);
  graphics.change({ preset: "hoch" });
  assert.deepEqual([refraction.value, sheenOn()], [1, true]);
});
