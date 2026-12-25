// Prüfseite für tools/check/steps/gebackenes-licht.mjs: Zeigt eine Fläche im Bild genau den gebackenen Wert?
import { BufferAttribute, HalfFloatType, HemisphereLight, Mesh, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, Vector4, WebGPURenderer } from "three/webgpu";
import { float, vec3 } from "three/tsl";
import { RoomMaterial } from "../src/materials/roomMaterial.ts";
import { LIGHT_VERSION, LIGHT_WIDTH, packDirection, packRgb9e5, type LightFile } from "../src/render/baked/lightFile.ts";
import { createMixer } from "../src/render/baked/mixer.ts";
import { createSeatLight } from "../src/render/baked/seatLight.ts";

const SIZE = 16, ROWS = 3;
/** Rot, Grün, Blau in der Bildmitte: gebacken aus der zweiten Zeile der Textur, halbe Schicht, und ohne gebackenes Licht. */
export async function measureBaked(forceWebGL: boolean): Promise<{ baked: number[]; half: number[]; plain: number[]; standard: number[] }> {
  const renderer = new WebGPURenderer({ forceWebGL }), target = new RenderTarget(SIZE, SIZE, { type: HalfFloatType });
  await renderer.init();
  const color = new Uint32Array(LIGHT_WIDTH * ROWS * 2).map((_, k) => { const layer = Math.floor(k / (LIGHT_WIDTH * ROWS)), i = k % (LIGHT_WIDTH * ROWS); return i >= LIGHT_WIDTH + 8 && i < LIGHT_WIDTH + 12 ? packRgb9e5(layer ? 1 : 2, 1, 0.5) : packRgb9e5(90, 0, 90); }), data = { color, direction: new Uint32Array(color.length).fill(packDirection(0, 0, 0.6, 0.6)) }, nothing = { color: new Uint32Array(), direction: new Uint32Array() };
  const file: LightFile = { version: LIGHT_VERSION, room: "test", hashes: {}, layers: ["a", "b"], base: 1, count: LIGHT_WIDTH * ROWS, height: ROWS, map: { size: 0, small: 0, corners: 0 }, probes: { min: [0, 0, 0], count: [1, 1, 1], spacing: 1 }, doors: [], words: 0, entries: [], data, mapData: nothing, smallData: nothing, uv: new Float32Array(), probeData: [], words32: new Uint32Array() };
  const seat = createSeatLight();
  seat.sit(file);
  const mixer = createMixer(renderer, file, seat);
  const scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10), plane = new PlaneGeometry(4, 4), light = new HemisphereLight(0xffffff, 0xffffff, 3);
  plane.setAttribute("color", new BufferAttribute(new Float32Array(16).fill(1), 4));
  camera.position.z = 2;
  const make = (baked: boolean) => { const m = new RoomMaterial(); m.colorNode = vec3(0.5); m.roughnessNode = float(1); m.metalnessNode = float(0); m.aoNode = float(0.25); if (baked) m.bakedNode = seat.light; return m; };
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
  mixer.dispose(); seat.dispose(); renderer.dispose();
  return { baked, half, plain, standard };
}

const EDGE = 4, SMALL = 2, EVEN = packDirection(0, 0, 0.6, 0.6);
/** Schichten mit eigener Farbe: Jede bleibt in der Summe erkennbar. Zwei sind immer an, drei haben die kleine Karte. */
const LAYERS: readonly [string, readonly [number, number, number]][] = [["a", [1, 0, 0]], ["b", [0, 1, 0]], ["c", [0, 0, 1]], ["d", [2, 0, 4]], ["e", [0, 8, 2]]];
const WEIGHTS = [1, 0.5, 2, 0.25, 0.75], SUM = [0, 1, 2].map((k) => LAYERS.reduce((all, [, color], i) => all + color[k]! * WEIGHTS[i]!, 0));
const fill = (texels: number, layers: typeof LAYERS) => ({ color: new Uint32Array(layers.flatMap(([, c]) => new Array<number>(texels).fill(packRgb9e5(...c)))), direction: new Uint32Array(texels * layers.length).fill(EVEN) });
const number = (h: number) => { const e = (h >> 10) & 31, m = h & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : (2 ** -14 * m) / 1024; };

/**
 * Zählt der Mischer jede Schicht genau einmal, mit ihrem Gewicht? Größter Fehler im Verhältnis der Farben, je Ecke und auf der
 * Karte. Danach setzt sich ein Raum mit weniger Schichten auf denselben Platz: Es bleibt bei einem Programm.
 */
export async function measureMix(forceWebGL: boolean): Promise<{ wrong: number; next: number; programs: number }> {
  const renderer = new WebGPURenderer({ forceWebGL }), seat = createSeatLight();
  await renderer.init();
  const mix = async (layers: typeof LAYERS, base: number, height: number, size: number, sum: readonly number[]) => {
    const file: LightFile = { version: LIGHT_VERSION, room: "test", hashes: {}, layers: layers.map(([id]) => id), base, count: LIGHT_WIDTH * height, height, map: { size, small: SMALL, corners: 0 }, probes: { min: [0, 0, 0], count: [1, 1, 1], spacing: 1 }, doors: [], words: 0, entries: [],
      data: fill(LIGHT_WIDTH * height, layers), mapData: fill(size * size, layers.slice(0, base)), smallData: fill(SMALL * SMALL, layers.slice(base)), uv: new Float32Array(), probeData: [], words32: new Uint32Array() };
    seat.sit(file);
    const mixer = createMixer(renderer, file, seat);
    layers.forEach(([id], i) => mixer.set(id, WEIGHTS[i]!));
    mixer.update();
    let wrong = 0;
    for (const target of [seat.vertices, seat.map]) {
      const px = [...(await renderer.readRenderTargetPixelsAsync(target, target.width - 1, target.height - 1, 1, 1) as Uint16Array).slice(0, 3)].map(number), all = px[0]! + px[1]! + px[2]!, wanted = sum[0]! + sum[1]! + sum[2]!;
      px.forEach((v, k) => { wrong = Math.max(wrong, all > 0 ? Math.abs(v / all - sum[k]! / wanted) : 1); });
    }
    mixer.dispose();
    return wrong;
  };
  const wrong = await mix(LAYERS, 2, 3, EDGE, SUM), next = await mix(LAYERS.slice(0, 2), 2, 1, 2 * EDGE, [1, 0.5, 0]);
  const programs = (renderer as unknown as { _pipelines: { caches: Map<string, unknown> } })._pipelines.caches.size;
  seat.dispose(); renderer.dispose();
  return { wrong, next, programs };
}
