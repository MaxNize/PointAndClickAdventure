import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { LIGHT_WIDTH, type LightFile } from "./lightFile.ts";
import { createMixer } from "./mixer.ts";
import { seatLight } from "./seatLight.ts";

const layer = (n: number) => ({ color: new Uint32Array(n), direction: new Uint32Array(n) });
const fileOf = (layers: number, base: number, height: number, size: number): LightFile => ({ room: "probe", layers: Array.from({ length: layers }, (_, i) => `s${i}`), base, height, map: { size, small: 2, corners: 1 }, uv: new Float32Array(2), data: layer(LIGHT_WIDTH * height * layers), mapData: layer(size * size * base), smallData: layer(4 * (layers - base)) } as unknown as LightFile);

test("FA-E-34: Räume mit verschieden vielen Schichten und Kartengrößen mischen auf einem Platz mit einem Programm und lassen nichts zurück", async () => {
  const gpu = await createFakeGpu(), seat = { parts: new Map() }, light = seatLight(seat), node = light.light;
  const visit = (file: LightFile) => gpu.count(() => { light.sit(file); const mixer = createMixer(gpu.renderer, file, light); assert.equal(mixer.update(), true); mixer.dispose(); });
  assert.equal((await visit(fileOf(9, 2, 7, 0))).pipelines, 1);
  assert.deepEqual(await visit(fileOf(5, 2, 3, 16)), { pipelines: 0, modules: 0, nodes: 0 });
  const { textures, texels } = gpu.live;
  assert.deepEqual(await visit(fileOf(2, 2, 1, 8)), { pipelines: 0, modules: 0, nodes: 0 });
  await visit(fileOf(5, 2, 3, 16));
  assert.deepEqual([gpu.live.textures, gpu.live.texels], [textures, texels]);
  assert.equal(seatLight(seat).light, node);
  assert.throws(() => createMixer(gpu.renderer, fileOf(33, 2, 1, 0), light), /bake\.layers-full/);
});

test("FA-E-31: Die Schichten gehen einzeln auf die Grafikkarte, je Schritt eine. Das Mischen danach lädt keine mehr", async () => {
  const gpu = await createFakeGpu(), light = seatLight({ parts: new Map() }), file = fileOf(5, 2, 3, 16);
  light.sit(file);
  const mixer = createMixer(gpu.renderer, file, light), writes: number[] = [], { initTexture } = gpu.renderer;
  let now = 0;
  gpu.renderer.initTexture = function (t) { now++; assert.equal((t as unknown as { layerUpdates: Set<number> }).layerUpdates.size, 1, "nur eine Schicht"); initTexture.call(this, t); };
  // Farbe und Richtung, je 5 Schichten der Ecken, 2 der Karte und 3 kleine
  for (const step of mixer.uploading()) { assert.equal(step, "Licht: Schicht"); writes.push(now); now = 0; }
  assert.deepEqual(writes, Array.from({ length: 20 }, () => 1));
  assert.equal(mixer.update(), true);
  assert.equal([...mixer.uploading()].length, 0);
  mixer.dispose();
});
