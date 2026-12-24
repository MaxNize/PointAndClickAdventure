// Prüfseite für tools/check/steps/gebackenes-licht.mjs: Zeigt eine Fläche im Bild genau den gebackenen Wert?
import { BufferAttribute, HalfFloatType, HemisphereLight, Mesh, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, Vector4, WebGPURenderer } from "three/webgpu";
import { float, vec3 } from "three/tsl";
import { RoomMaterial } from "../src/materials/roomMaterial.ts";
import { LIGHT_VERSION, LIGHT_WIDTH, packDirection, packRgb9e5 } from "../src/render/baked/lightFile.ts";
import { createMixer } from "../src/render/baked/mixer.ts";
import { bakedLight, createUvTexture } from "../src/render/baked/sample.ts";

const SIZE = 16, ROWS = 3;
/** Rot, Grün, Blau in der Bildmitte: gebacken aus der zweiten Zeile der Textur, halbe Schicht, und ohne gebackenes Licht. */
export async function measureBaked(forceWebGL: boolean): Promise<{ baked: number[]; half: number[]; plain: number[]; standard: number[] }> {
  const renderer = new WebGPURenderer({ forceWebGL }), target = new RenderTarget(SIZE, SIZE, { type: HalfFloatType });
  await renderer.init();
  const color = new Uint32Array(LIGHT_WIDTH * ROWS * 2).map((_, k) => { const layer = Math.floor(k / (LIGHT_WIDTH * ROWS)), i = k % (LIGHT_WIDTH * ROWS); return i >= LIGHT_WIDTH + 8 && i < LIGHT_WIDTH + 12 ? packRgb9e5(layer ? 1 : 2, 1, 0.5) : packRgb9e5(90, 0, 90); }), data = { color, direction: new Uint32Array(color.length).fill(packDirection(0, 0, 0.6, 0.6)) }, nothing = { color: new Uint32Array(), direction: new Uint32Array() };
  const mixer = createMixer(renderer, { version: LIGHT_VERSION, room: "test", hashes: {}, layers: ["a", "b"], base: 1, count: LIGHT_WIDTH * ROWS, height: ROWS, map: { size: 0, small: 0, corners: 0 }, probes: { min: [0, 0, 0], count: [1, 1, 1], spacing: 1 }, doors: [], words: 0, entries: [], data, mapData: nothing, smallData: nothing, uv: new Float32Array(), probeData: [], words32: new Uint32Array() });
  const scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10), plane = new PlaneGeometry(4, 4), light = new HemisphereLight(0xffffff, 0xffffff, 3);
  plane.setAttribute("color", new BufferAttribute(new Float32Array(16).fill(1), 4));
  camera.position.z = 2;
  const make = (baked: boolean) => { const m = new RoomMaterial(); m.colorNode = vec3(0.5); m.roughnessNode = float(1); m.metalnessNode = float(0); m.aoNode = float(0.25); if (baked) m.bakedNode = bakedLight({ vertices: mixer.vertices, map: mixer.map, uv: createUvTexture({ uv: new Float32Array(2) }) }); return m; };
  const mesh = new Mesh(plane, make(true));
  scene.add(mesh, light);
  const read = async () => {
    mixer.update();
    renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null);
    const px = await renderer.readRenderTargetPixelsAsync(target, SIZE / 2, SIZE / 2, 1, 1) as Uint16Array;
    return [...px.slice(0, 3)].map((h) => { const e = (h >> 10) & 31, m = h & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : (2 ** -14 * m) / 1024; });
  };
  mesh.userData.baked = new Vector4(LIGHT_WIDTH + 8, 4, 1, 1);
  const baked = await read();
  mixer.set("a", 0.5); mixer.set("b", 0.5);
  const half = await read();
  delete mesh.userData.baked;
  const plain = await read();
  mesh.material = make(false);
  const standard = await read();
  mixer.dispose(); renderer.dispose();
  return { baked, half, plain, standard };
}
