import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Mesh, MeshStandardNodeMaterial, SpotLight, type WebGPURenderer } from "three/webgpu";
import { warmPass } from "./warmPass.ts";

for (const where of ["onBeforeRender", "onBeforeShadow"] as const) test(`FA-E-31: Wirft beim Aufwärmen ein Netz in ${where}, steht der Renderer danach wie vorher`, async () => {
  const { renderer, scene, main, draw, count } = await createFakeGpu(), box = new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial()), lamp = new SpotLight();
  box.castShadow = box.receiveShadow = lamp.castShadow = true;
  lamp.position.z = 5;
  scene.name = "Spiel";
  scene.add(box, lamp, lamp.target);
  draw();
  const inner = renderer as unknown as Record<string, unknown>, state = () => [
    renderer.getRenderTarget(), renderer.getMRT(), renderer.getRenderObjectFunction(), renderer.getClearAlpha(), renderer.autoClear, scene.name, scene.overrideMaterial, scene.matrixWorldAutoUpdate,
    ...["_callDepth", "_currentRenderContext", "_currentRenderObjectFunction", "_handleObjectFunction", "_currentRenderBundle"].map((k) => inner[k]),
  ], before = state(), warm = warmPass(renderer, () => main);
  box[where] = () => { throw new Error("kaputt"); };
  assert.throws(warm.draw, /kaputt/);
  box[where] = () => {};
  state().forEach((v, i) => assert.ok(v === before[i], `Wert ${i} des Renderers ist verstellt`));
  assert.deepEqual(await count(draw), { pipelines: 0, modules: 0, nodes: 0 }, "Das nächste Bild baut nichts neu");
});

test("FA-E-31: Nur in WebGL2 wartet das Aufwärmen nach dem Zeichnen auf die Grafik", async (t) => {
  const asked: string[] = [], on = (isWebGLBackend: boolean) => warmPass({ backend: { isWebGLBackend }, getContext: () => ({ getError: () => { asked.push("Grafik"); return 0; } }) } as unknown as WebGPURenderer, () => { throw new Error("hier zeichnet niemand"); });
  const before = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (go) => { asked.push("Bild"); go(0); return 0; };
  t.after(() => { globalThis.requestAnimationFrame = before; });
  await on(true).settle?.();
  await on(true).calm();
  assert.deepEqual(asked.splice(0), ["Grafik", "Bild", "Grafik", "Bild"]);
  await on(false).calm();
  assert.deepEqual([on(false).settle, asked], [undefined, []], "WebGPU behält seinen Weg");
});
