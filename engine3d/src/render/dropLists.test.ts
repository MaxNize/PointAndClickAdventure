import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Mesh, MeshStandardNodeMaterial, type WebGPURenderer } from "three/webgpu";
import { dropLastRead, dropRenderLists } from "./dropLists.ts";

test("FA-E-31: Die Listen von three heißen noch so, wie `dropLists` sie sucht. Sonst meldet es sich, statt still nichts zu tun", async (t) => {
  const gpu = await createFakeGpu(), { mock } = t.mock.method(console, "error", () => {}), told = () => mock.calls.map((c) => /^render\.drop-off: .*?\((.*?)\)/.exec(String(c.arguments[0]))?.[1]);
  gpu.scene.add(new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial()));
  await gpu.compile(); gpu.draw();
  const { nodeBuilderCache } = (gpu.renderer as unknown as { _nodes: { nodeBuilderCache: Map<unknown, { updateNodes?: unknown }> } })._nodes;
  assert.ok(nodeBuilderCache.size > 0, "sonst prüfte das hier nichts");
  dropRenderLists(gpu.renderer); dropLastRead(gpu.renderer);
  assert.deepEqual(told(), []);
  const other = {} as WebGPURenderer;
  dropRenderLists(other); dropLastRead(other);
  assert.deepEqual(told(), ["_renderLists", "nodeBuilderCache"]);
  delete [...nodeBuilderCache.values()][0]!.updateNodes;
  dropLastRead(gpu.renderer);
  assert.equal(told()[2], "updateNodes, updateBeforeNodes, updateAfterNodes");
});
