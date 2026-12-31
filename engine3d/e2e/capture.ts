// Prüfseite für tools/check/steps/spiegelung.mjs: Nimmt `createCapture` dasselbe auf wie `PMREMGenerator.fromScene`, und zwar mit
// den Programmen des Hauptpasses? Kleine Bühne, auf der jede Himmelsrichtung anders aussieht, mit Lampe, Schatten und Hintergrund.
import { AmbientLight, BoxGeometry, Color, DataUtils, Mesh, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, SpotLight, Vector3, WebGPURenderer, type CubeRenderTarget } from "three/webgpu";
import { color, float, lights as lightsNode, pmremTexture, positionWorld, sin, uniform } from "three/tsl";
import { RoomMaterial } from "../src/materials/roomMaterial.ts";
import { CAPTURE_SIZE, createCapture } from "../src/render/capture.ts";
import { createPipeline } from "../src/render/pipeline.ts";
import { QUALITY } from "../src/render/quality.ts";
import { warmPass } from "../src/world/warmPass.ts";
import { nextFrame } from "./frames.ts";

export type CaptureCheck = {
  /** Neue Programme der ersten Aufnahme und einer weiteren von anderer Stelle */ first: number; again: number;
  /** Je Seite: mittlerer Abstand (Median) zu `fromScene` in Stufen von 255, und der zur gespiegelten Seite als Gegenprobe */ faces: number[]; mirrored: number[];
  /** Größter Wert einer leeren Spiegelung */ empty: number;
};

/** Zählt je Prüfung mit eigenem Zähler: ein Programm = ein `createRenderPipeline` (WebGPU) oder `linkProgram` (WebGL2). */
export function countPrograms(renderer: WebGPURenderer): { now: number } {
  const count = { now: 0 }, { device, gl } = renderer.backend as unknown as { device?: Record<string, unknown>; gl?: Record<string, unknown> };
  for (const [on, name] of [[device, "createRenderPipeline"], [device, "createRenderPipelineAsync"], [gl, "linkProgram"]] as const) {
    if (!on) continue;
    const make = on[name] as (...args: unknown[]) => unknown;
    on[name] = (...args: unknown[]) => { count.now++; return make.apply(on, args); };
  }
  return count;
}

const byte = (half: number) => { const x = Math.min(1, Math.max(0, DataUtils.fromHalfFloat(half))); return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055); };
/** Median der Abstände, `flip` liest `b` seitenverkehrt */
function median(a: Uint16Array, b: Uint16Array, flip = false): number {
  const out: number[] = [];
  for (let i = 0; i < a.length; i++) { if (i % 4 === 3) continue; const p = i >> 2, x = p % CAPTURE_SIZE; out.push(Math.abs(byte(a[i]!) - byte(b[flip ? 4 * (p - x + CAPTURE_SIZE - 1 - x) + (i % 4) : i]!))); }
  return out.sort((x, y) => x - y)[out.length >> 1]!;
}
export const readFace = async (renderer: WebGPURenderer, target: CubeRenderTarget, face: number) => (await renderer.readRenderTargetPixelsAsync(target, 0, 0, CAPTURE_SIZE, CAPTURE_SIZE, 0, face) as Uint16Array).slice();
export async function compareCubes(renderer: WebGPURenderer, got: CubeRenderTarget, wanted: CubeRenderTarget): Promise<Pick<CaptureCheck, "faces" | "mirrored">> {
  const faces: number[] = [], mirrored: number[] = [];
  for (let f = 0; f < 6; f++) { const a = await readFace(renderer, got, f), b = await readFace(renderer, wanted, f); faces.push(median(a, b)); mirrored.push(median(a, b, true)); }
  return { faces, mirrored };
}

export async function checkCapture(forceWebGL: boolean, quality: "hoch" | "niedrig"): Promise<CaptureCheck> {
  const renderer = new WebGPURenderer({ forceWebGL }), scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.1, 60);
  renderer.setSize(128, 128);
  await renderer.init();
  renderer.shadowMap.enabled = true;
  scene.background = new Color(0x120b10);
  camera.position.set(0, 1.5, 3); camera.lookAt(0, 1, 0);
  const lamp = new SpotLight(0xffe0c0, 60, 0, 1.1, 0.5), lit = lightsNode([new AmbientLight(0x8090b0, 1.5), lamp]);
  lamp.position.set(1, 3.6, 0.5); lamp.target.position.set(-1, 0, -1); lamp.castShadow = true;
  lamp.updateMatrixWorld(); lamp.target.updateMatrixWorld();
  const pipeline = createPipeline({ renderer, scene, camera, quality: QUALITY[quality] }), capture = createCapture(renderer, () => pipeline.scenePass), mirror = capture.empty(), other = capture.empty();
  const envNode = pmremTexture(mirror.texture).mul(uniform(0)) as unknown as RoomMaterial["envNode"];
  const put = (mesh: Mesh, hex: number, at: [number, number, number], turn: [number, number, number] = [0, 0, 0]) => {
    const material = new RoomMaterial();
    // Schräg gestreift: So fällt eine gedrehte oder gespiegelte Seite auf.
    Object.assign(material, { colorNode: color(hex).mul(sin(positionWorld.x.add(positionWorld.y.mul(0.6)).add(positionWorld.z.mul(0.35)).mul(4)).mul(0.4).add(0.6)), roughnessNode: float(0.5), metalnessNode: float(0.1), lightsNode: lit, envNode });
    mesh.material = material; mesh.position.set(...at); mesh.rotation.set(...turn); mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  };
  const wall = () => new Mesh(new PlaneGeometry(8, 8)), q = Math.PI / 2;
  put(wall(), 0xc05040, [4, 2, 0], [0, -q, 0]); put(wall(), 0x40a060, [-4, 2, 0], [0, q, 0]); put(wall(), 0x4060c0, [0, 2, -4]);
  put(wall(), 0xb0a030, [0, 2, 4], [0, 2 * q, 0]); put(wall(), 0x909090, [0, 0, 0], [-q, 0, 0]); put(wall(), 0xa040a0, [0, 4, 0], [q, 0, 0]);
  put(new Mesh(new SphereGeometry(0.4, 24, 16)), 0xe0c080, [1.4, 0.7, -1.2]); put(new Mesh(new BoxGeometry(0.6, 1.2, 0.6)), 0x60c0c0, [-1.3, 0.6, 1]);

  // Wie im Spiel: erst im Hintergrund übersetzen, dann einmal samt Schatten zeichnen.
  const warm = warmPass(renderer, () => pipeline.scenePass);
  scene.traverse((o) => { o.frustumCulled = false; });
  await warm.compile();
  warm.draw();
  const count = countPrograms(renderer);
  const shoot = (from: Vector3, into: CubeRenderTarget) => { const before = count.now, sides = capture.begin(scene, from, into); do nextFrame(renderer); while (sides.next()); return count.now - before; };
  const blank = await readFace(renderer, other, 0), at = new Vector3(0.3, 1.6, 0.2), again = new Vector3(-0.5, 1.2, 0.4);
  const first = shoot(at, mirror), second = shoot(again, other);
  const generator = new PMREMGenerator(renderer), wanted = generator.fromScene(scene, 0, 0.05, 40, { size: CAPTURE_SIZE, position: at });
  const out = { first, again: second, ...await compareCubes(renderer, mirror, wanted), empty: blank.reduce((most, v, i) => (i % 4 === 3 ? most : Math.max(most, byte(v))), 0) };
  renderer.dispose();
  return out;
}
