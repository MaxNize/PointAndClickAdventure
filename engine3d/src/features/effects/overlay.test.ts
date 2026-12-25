import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, type RenderTarget, type WebGPURenderer } from "three/webgpu";
import type { PipelineHooks } from "../../render/pipeline.ts";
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
