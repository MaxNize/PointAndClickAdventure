import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, DoubleSide, Group, HalfFloatType, LinearSRGBColorSpace, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, RenderTarget, Scene, type WebGPURenderer } from "three/webgpu";
import type { PipelineHooks } from "../../render/pipeline.ts";
import { deeper } from "../../world/warmPass.ts";
import { createGlowPass } from "./overlay.ts";

test("FA-E-31: Effekte übersetzen Netz für Netz für ihr eigenes Ziel, und die Arbeit endet auch in einem Zug, ohne auf die Grafik zu warten", () => {
  let target: RenderTarget | null = null;
  const seen: { depth: boolean; name: string | undefined }[] = [];
  const renderer = {
    depth: true, getRenderTarget: () => target, setRenderTarget(t: RenderTarget | null) { target = t; },
    compileAsync() { seen.push({ depth: renderer.depth, name: target?.texture.name }); return new Promise<void>(() => {}); },
  };
  const pipeline = { addOverlay: () => () => {}, setFloorEffects() {} } as unknown as PipelineHooks, root = new Group();
  const pass = createGlowPass({ renderer: renderer as unknown as WebGPURenderer, camera: new PerspectiveCamera(), pipeline, scale: () => 1 });
  for (let i = 0; i < 3; i++) root.add(new Mesh(new BoxGeometry(), new MeshBasicNodeMaterial()));
  pass.scene.add(root);
  const work = pass.compile(root);
  let steps = 1;
  while (work.next()) assert.ok(++steps < 10, "endet nie");
  assert.deepEqual(seen, Array(3).fill({ depth: false, name: "effekte" }));
  assert.deepEqual([target, renderer.depth], [null, true], "der Renderer ist wie vorher");
});

test("FA-E-31: Nimmt der Raum seine Spiegelung auf, während ein Effekt noch übersetzt, passt das Programm trotzdem zum Zeichnen", async (t) => {
  const { renderer, camera, count } = await createFakeGpu(), root = new Group();
  let draw = () => {};
  const pipeline = { addOverlay(_: unknown, options: { draw(): void }) { ({ draw } = options); return () => {}; }, setFloorEffects() {} } as unknown as PipelineHooks;
  const pass = createGlowPass({ renderer, camera, pipeline, scale: () => 1 });
  root.add(new Mesh(new BoxGeometry(), new MeshBasicNodeMaterial({ transparent: true, side: DoubleSide })));
  pass.scene.add(root);
  // Ziel wie bei der Aufnahme in three (PMREMGenerator.js): gleiches Format, anderer Farbraum
  const picture = new RenderTarget(4, 4, { type: HalfFloatType, colorSpace: LinearSRGBColorSpace, depthBuffer: false });
  // Langsamer Rechner: three macht nach jeder Seite des Netzes eine Pause.
  let now = 0;
  t.mock.method(performance, "now", () => (now += 1000));
  const early = await count(async () => {
    pass.compile(root).next();
    renderer.setRenderTarget(picture); renderer.render(new Scene(), new PerspectiveCamera()); renderer.setRenderTarget(null);
    await new Promise((next) => setTimeout(next, 50));
  });
  assert.equal(early.pipelines, 2, "Rück- und Vorderseite");
  pass.prepare(true, 1);
  assert.deepEqual(await count(() => deeper(renderer, draw)), { pipelines: 0, modules: 0, nodes: 0 }, "beim ersten Zeichnen entsteht nichts mehr");
});
