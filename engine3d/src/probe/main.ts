// Probeszene: Lastszene in der echten Bildkette, zum Ansehen (`npm run dev`), für Bilder und für die Messung.
import type { MeshStandardNodeMaterial} from "three/webgpu";
import { BundleGroup, PerspectiveCamera, Scene } from "three/webgpu";
import { lights as lightsNode } from "three/tsl";
import { measure } from "../render/measure.ts";
import { exposePage } from "../render/pageHook.ts";
import { createPipeline } from "../render/pipeline.ts";
import { createRenderer, setOutputSize, type RendererInfo } from "../render/renderer.ts";
import { createEnvironment, createLights } from "./lights.ts";
import { createMaterials, libraryMaterials } from "./materials.ts";
import { readOptions } from "./options.ts";
import { createRoom } from "./room.ts";
import { mountDeviceLost } from "../ui/loss/standalone.tsx";

mountDeviceLost();

type Shot = { from: [number, number, number]; to: [number, number, number]; fov: number };
const VIEWS: Record<string, Shot> = {
  standard: { from: [4.8, 2.5, 11.3], to: [4.8, 1.75, 1.5], fov: 34 },
  werkbank: { from: [4.4, 1.9, 5.2], to: [3.7, 1.1, 1.0], fov: 34 },
  kessel: { from: [5.6, 1.7, 5.6], to: [8.2, 1.2, 0.8], fov: 38 },
  figur: { from: [4.8, 1.5, 7.2], to: [4.8, 0.95, 3.3], fov: 30 },
};

async function start() {
  const options = readOptions(location.search);
  if (!(options.view in VIEWS)) throw new Error(`Unbekannte Ansicht: ${options.view}`);
  const { quality, off, output } = options;
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const { renderer, info } = await createRenderer({ canvas, forceWebGL: options.forceWebGL });
  setOutputSize(renderer, ...output);

  const scene = new Scene();
  scene.environment = createEnvironment(renderer);
  scene.environmentIntensity = 0.55;
  const mats = createMaterials();
  if (options.library) Object.assign(mats, libraryMaterials());
  const room = createRoom(mats, options);
  const lights = createLights(quality, !off.has("grid"));
  if (off.has("shadow")) lights.sun.castShadow = false;
  scene.add(room.root, lights.root);
  room.root.add(...room.fixed);

  scene.traverse((o) => {
    const material = (o as { material?: MeshStandardNodeMaterial }).material;
    if (!material || material.lightsNode) return;
    if (!off.has("lightsnode")) material.lightsNode = lightsNode(lights.all);
    if (off.has("materials")) material.colorNode = material.roughnessNode = material.metalnessNode = null;
  });

  const camera = new PerspectiveCamera(34, output[0] / output[1], 0.1, 60);
  const setView = (name: string) => {
    const shot = VIEWS[name];
    if (!shot) throw new Error(`Unbekannte Ansicht: ${name}`);
    camera.position.set(...shot.from);
    camera.fov = shot.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(...shot.to);
  };
  setView(options.view);

  let bakeMs = 0;
  if (lights.grid) {
    const from = performance.now();
    lights.grid.bake(renderer, scene, { bounces: 1, near: 0.05, far: 20 });
    bakeMs = performance.now() - from;
  }
  // Unbewegtes in eine BundleGroup, um ihren Nutzen zu messen. Erst nach dem Backen: Das Sondengitter zeichnet mit einer
  // ArrayCamera, und die bricht in three 0.188 innerhalb einer BundleGroup ab (setViewport fehlt dem Bundle).
  if (options.bundle) {
    const bundle = new BundleGroup();
    bundle.add(...room.fixed);
    scene.add(bundle);
  }
  const pipeline = createPipeline({ renderer, scene, camera, quality, sun: lights.sun, noTemporal: off.has("taa"), debug: options.show });
  if (options.dof) pipeline.controls.blur.value = 1.2;

  let time = 1.3, frozen = false;
  const frame = (dtMs: number) => {
    if (!frozen && options.motion) time += dtMs / 1000;
    room.pose(time);
    lights.updateShadows(time);
    pipeline.render();
  };
  // Übersetzt alle Programme und füllt den Verlauf der Kantenglättung.
  for (let i = 0; i < 4 || !pipeline.smoothed; i++) { frame(16); await new Promise(requestAnimationFrame); }

  const label = document.getElementById("info")!;
  if (options.ui) label.textContent = `${info.adapter} (${info.backend}), Stufe ${quality.name}, ${room.triangles.toLocaleString("de")} Dreiecke, ${room.calls} Aufrufe`;
  console.info(`Probeszene: ${room.triangles} Dreiecke, ${room.calls} Aufrufe, Sondengitter ${bakeMs.toFixed(0)} ms (CPU)`);

  let running = true, last = performance.now();
  const loop = (now: number) => {
    if (!running) return;
    frame(Math.min(100, now - last));
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return {
    info, output, setView, setTime(seconds: number) { time = seconds; frozen = true; },
    async play(from: number, frames: number) {
      running = false;
      time = from;
      frozen = false;
      for (let i = 0; i < frames; i++) { await new Promise(requestAnimationFrame); frame(1000 / 60); }
      await new Promise(requestAnimationFrame);
    },
    async measure(o: Parameters<typeof measure>[2]) {
      running = false;
      await new Promise(requestAnimationFrame);
      return measure(renderer, frame, o);
    },
  };
}

const app = start();
exposePage({
  ready: app.then(() => undefined),
  info: () => { if (!current) throw new Error("Seite ist noch nicht bereit"); return { ...current.info, output: current.output }; },
  views: Object.keys(VIEWS),
  setView: (name) => current?.setView(name),
  setTime: (seconds) => current?.setTime(seconds),
  async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); },
  async play(from, frames) { await (await app).play(from, frames); },
  async measure(o) { return (await app).measure(o); },
});
let current: { info: RendererInfo; output: [number, number]; setView(n: string): void; setTime(s: number): void } | undefined;
app.then((a) => { current = a; }, (e) => { document.getElementById("info")!.textContent = `Fehler: ${String(e)}`; throw e; });
