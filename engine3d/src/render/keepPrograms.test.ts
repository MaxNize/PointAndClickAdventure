import { createFakeGpu, type FakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Mesh, MeshStandardNodeMaterial, PointLight, SpotLight, type Light, type WebGPURenderer } from "three/webgpu";
import { lights as lightsNode } from "three/tsl";
import { keep } from "../materials/kept.ts";
import { createProgramKeeper } from "./keepPrograms.ts";
import { settleShaders } from "./sameShaders.ts";

const lamp = (): Light[] => { const spot = new SpotLight(); spot.castShadow = true; return [spot, new PointLight()]; };
async function setup() {
  const gpu = await createFakeGpu(), lights = lightsNode(lamp()), material = (seat: boolean) => { const m = Object.assign(new MeshStandardNodeMaterial(), { lightsNode: lights }); return seat ? keep(m) : m; };
  settleShaders(gpu.renderer);
  return { gpu, lights, material, keeper: createProgramKeeper(gpu.renderer) };
}
/** Ein Netz kommt ins Bild und geht wieder */
async function visit(gpu: FakeGpu, material: MeshStandardNodeMaterial, before = () => {}) {
  const mesh = new Mesh(new BoxGeometry(), material);
  mesh.castShadow = mesh.receiveShadow = true;
  gpu.scene.add(mesh);
  const made = await gpu.count(async () => { await gpu.compile(); gpu.draw(); });
  before();
  gpu.scene.remove(mesh);
  mesh.geometry.dispose();
  (mesh as unknown as { dispatchEvent(e: { type: string }): void }).dispatchEvent({ type: "dispose" });
  return made;
}

test("FA-E-31: Der Halter behält Programme und die Aufbauten der Plätze, auch die der Schatten", async () => {
  const { gpu, material, keeper } = await setup(), seat = material(true);
  assert.ok((await visit(gpu, seat)).nodes > 1, "Farbe und Schatten");
  assert.ok((await visit(gpu, seat, () => keeper.keep())).nodes > 1, "ohne Halter baut es neu");
  assert.deepEqual(await visit(gpu, seat), { pipelines: 0, modules: 0, nodes: 0 });
  assert.equal(keeper.keep(), 0, "nichts Neues zu halten");
});

test("FA-E-31: Von Materialien eines Raums bleiben nur die Programme, ihr Aufbau hielte Texturen fest", async () => {
  const { gpu, material, keeper } = await setup();
  await visit(gpu, material(false), () => keeper.keep());
  assert.deepEqual([keeper.count > 0, keeper.builds], [true, 0]);
  const again = await visit(gpu, material(false));
  assert.deepEqual([again.pipelines, again.modules, again.nodes > 0], [0, 0, true]);
});

test("FA-E-31: Bekommt ein Platz andere Lampen, gibt der Halter die alten Aufbauten her", async () => {
  const { gpu, lights, material, keeper } = await setup(), seat = material(true), builds: number[] = [];
  for (let i = 0; i < 4; i++) {
    await visit(gpu, seat, () => { keeper.keep(); builds.push(keeper.builds); });
    lights.setLights(lamp()); seat.needsUpdate = true;
  }
  assert.ok(builds[0]! > 0);
  assert.deepEqual(builds, builds.map(() => builds[0]!));
});

test("FA-E-31: Nach einem Grafikwechsel gibt clear alle Aufbauten her, die Programme bleiben", async () => {
  const { gpu, material, keeper } = await setup(), seat = material(true);
  await visit(gpu, seat, () => keeper.keep());
  const programs = keeper.count;
  assert.ok(keeper.builds > 0);
  keeper.clear();
  assert.deepEqual([keeper.builds, keeper.count], [0, programs]);
  const again = await visit(gpu, seat);
  assert.deepEqual([again.pipelines, again.modules, again.nodes > 0], [0, 0, true], "three hat die Aufbauten wirklich vergessen");
});

test("FA-E-31: Kennt der Halter three nicht wieder, meldet er es und hält nichts", (t) => {
  const seen = t.mock.method(console, "error", () => {}), keeper = createProgramKeeper({} as WebGPURenderer);
  keeper.clear();
  assert.deepEqual([keeper.keep(), keeper.count, keeper.builds], [0, 0, 0]);
  assert.match(String(seen.mock.calls[0]!.arguments[0]), /render\.keep-off/);
});

test("FA-E-31: Zählt three seine Nutzer unter anderem Namen, meldet der Halter es einmal und fasst nichts an", async (t) => {
  const { gpu, material, keeper } = await setup(), seen = t.mock.method(console, "error", () => {});
  await visit(gpu, material(true), () => {
    const { _pipelines, _nodes } = gpu.renderer as unknown as { _pipelines: { caches: Map<unknown, object> }; _nodes: { nodeBuilderCache: Map<unknown, object> } };
    const counted = [..._pipelines.caches.values(), ..._nodes.nodeBuilderCache.values()] as { usedTimes?: number }[], before = counted.map((c) => c.usedTimes);
    for (const c of counted) delete c.usedTimes;
    assert.equal(keeper.keep(), 0);
    assert.deepEqual([keeper.count, keeper.builds, counted.some((c) => "usedTimes" in c)], [0, 0, false]);
    counted.forEach((c, i) => { c.usedTimes = before[i]!; });
  });
  assert.deepEqual(seen.mock.calls.map((c) => String(c.arguments[0]).split(":")[0]), ["render.keep-off"]);
});
