import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Group, Mesh, MeshStandardNodeMaterial, SpotLight, type WebGPURenderer } from "three/webgpu";
import { createTargetHolder } from "../render/holdTargets.ts";
import type { Stage } from "./stage.ts";
import { warmPass } from "./warmPass.ts";
import { createWarmup } from "./warmup.ts";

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

test("FA-E-31: Ein einzelnes Netz übersetzt three mit Ziel, Farbzielen und Lampen des Hauptpasses, das Zeichnen baut danach nichts neu", async (t) => {
  const { renderer, scene, main, draw, count } = await createFakeGpu(), box = new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial({ flatShading: true })), other = new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial());
  scene.add(new SpotLight(), other);
  draw();
  scene.add(box);
  const compile = t.mock.method(renderer, "compileAsync"), before = [renderer.getRenderTarget(), renderer.getMRT(), renderer.contextNode];
  assert.ok((await count(() => warmPass(renderer, () => main).compile(box))).nodes > 0);
  const [what, , target] = compile.mock.calls[0]!.arguments;
  assert.ok(compile.mock.callCount() === 1 && what === box && target === scene);
  assert.ok([renderer.getRenderTarget(), renderer.getMRT(), renderer.contextNode].every((v, i) => v === before[i]), "der Renderer ist verstellt");
  assert.deepEqual(await count(draw), { pipelines: 0, modules: 0, nodes: 0 });
});

test("FA-E-31: Auch ein einzelnes Netz hält das Ziel des Hauptpasses fest, bis es übersetzt ist, auch wenn es scheitert", async (t) => {
  const { renderer, main } = await createFakeGpu(), box = new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial()), free = t.mock.method(main, "dispose", () => {});
  const held = createTargetHolder()(main), warm = warmPass(renderer, () => held);
  for (const fails of [false, true]) {
    const slow = Promise.withResolvers<void>();
    t.mock.method(renderer, "compileAsync", () => slow.promise);
    const over = warm.compile(box).catch(() => "gescheitert"), before = free.mock.callCount();
    held.dispose();
    assert.equal(free.mock.callCount(), before, "das Ziel geht zu früh");
    if (fails) slow.reject(new Error("kaputt")); else slow.resolve();
    assert.equal(await over, fails ? "gescheitert" : undefined);
    assert.equal(free.mock.callCount(), before + 1);
  }
});

test("FA-E-31: Steht ein Netz unter einem spiegelnden Elternteil, das noch nie gezeichnet wurde, passt sein Programm trotzdem", async () => {
  const { renderer, scene, main, count } = await createFakeGpu(), room = (id: string) => ({ id, group: new Group() }), a = room("a"), b = room("b"), rooms = new Map([["a", a], ["b", b]]);
  const mirrored = new Group();
  b.group.visible = false;
  b.group.add(mirrored.add(new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial())));
  a.group.add(new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial()));
  scene.add(a.group, b.group);
  const pass = warmPass(renderer, () => main), late: Promise<unknown>[] = [];
  const warmup = await createWarmup({ stage: { scene, rooms, room: (id: string) => rooms.get(id)! } as unknown as Stage, first: "a", ...pass, draw() { late.push(count(pass.draw)); }, reveal: () => Promise.resolve() });
  mirrored.scale.x = -1; // erst jetzt: Beim Startraum hat three alle Matrizen gerechnet
  await warmup.heat("b", () => Promise.resolve());
  assert.deepEqual(await Promise.all(late), [{ pipelines: 0, modules: 0, nodes: 0 }]);
});
