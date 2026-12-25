// Der Saum gibt her, was er hervorgehoben hat. Gezählt wird auf der nachgebauten Grafikkarte.
import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { Bone, BoxGeometry, DepthTexture, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshBasicNodeMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute, type BufferGeometry, type Object3D } from "three/webgpu";
import { texture } from "three/tsl";
import { freeTree } from "../world/freeRoom.ts";
import { dropLastRead, dropRenderLists } from "./dropLists.ts";
import { createHighlight } from "./highlight.ts";
import type { Pipeline } from "./pipeline.ts";

function skinned(): SkinnedMesh {
  const shape = new BoxGeometry(), n = shape.attributes.position!.count, mesh = new SkinnedMesh(shape, new MeshBasicNodeMaterial()), bone = new Bone();
  shape.setAttribute("skinIndex", new Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  shape.setAttribute("skinWeight", new Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  mesh.add(bone);
  mesh.bind(new Skeleton([bone]));
  return mesh;
}

async function setup() {
  const gpu = await createFakeGpu(), { renderer, camera } = gpu;
  let paint = () => {};
  const pipeline = { sceneDepth: texture(new DepthTexture(4, 4)), addOverlay(_: unknown, { draw }: { draw(): void }) { paint = draw; return () => {}; } } as unknown as Pipeline;
  const highlight = createHighlight({ renderer, camera, pipeline });
  camera.position.z = 5; camera.updateMatrixWorld();
  gpu.scene.add(new Mesh(new BoxGeometry(), new MeshBasicNodeMaterial())); // bleibt stehen, damit es auch danach etwas zu zeichnen gibt
  /** Wie im Spiel: Zeiger auf ein Ziel, ein Bild, Zeiger weg, der Saum klingt ab */
  const hover = (glow = true) => {
    const room = new Group(), meshes = [new Mesh(new BoxGeometry(), new MeshBasicNodeMaterial()), new InstancedMesh(new BoxGeometry(), new MeshBasicNodeMaterial(), 3), skinned()], clip = new Mesh(new BoxGeometry(4, 4, 4));
    room.add(...meshes, clip); gpu.scene.add(room); room.updateMatrixWorld(true);
    gpu.draw();
    if (glow) { highlight.set({ meshes, clip }); highlight.update(1); paint(); }
    const during = gpu.live.buffers;
    highlight.set(undefined); highlight.update(1); highlight.update(1);
    // Der Raum geht wie in src/world/roomExit.ts.
    freeTree(room); dropRenderLists(renderer); dropLastRead(renderer);
    gpu.draw();
    return { during, room: new WeakRef<Object3D>(room), shape: new WeakRef<BufferGeometry>(meshes[0]!.geometry) };
  };
  return { gpu, hover };
}

test("FA-E-31: Nach dem Hervorheben bleibt nichts auf der Grafikkarte liegen, egal wie oft", async () => {
  const { gpu, hover } = await setup();
  hover();
  const after = { ...gpu.live }, { during } = hover();
  assert.ok(during > after.buffers, "der Saum belegt Puffer, sonst sagt die Zählung nichts");
  hover();
  assert.deepEqual({ ...gpu.live }, after);
  // Die Netze des Raums sind neu und bauen, der Saum nicht: Sonst stockte das Bild bei jedem Zeigen.
  assert.equal((await gpu.count(() => { hover(); })).pipelines, (await gpu.count(() => { hover(false); })).pipelines);
});

test("FA-E-31: Ist der Saum abgeklungen, hält er weder den Raum noch die Formen des Ziels fest", async () => {
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void, { hover } = await setup(), { room, shape } = hover();
  for (let i = 0; i < 10 && (room.deref() || shape.deref()); i++) { await new Promise((next) => setTimeout(next, 10)); collect(); }
  assert.deepEqual([room.deref() === undefined, shape.deref() === undefined], [true, true]);
});
