// Stilprobe: Presse und Lio in der rechten hinteren Ecke der Werkstatt, mit dem Licht des Spiels.
// Eigenes Asset dazustellen: with=uhr@6.6,0,0,2.4 (x, z, Drehung in Grad, Höhe; mehrere mit „;“), wegräumen: hide=lio,siegelpresse
// Aufruf: viewer.html?scene=stilprobe&quality=hoch. Ansichten: npm run shot -- --scene viewer --query "scene=stilprobe" --view all
import { AgXToneMapping, Color, PerspectiveCamera, PMREMGenerator, Scene, Vector3, type DirectionalLight } from "three/webgpu";
import { lights as lightsNode } from "three/tsl";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createRoomRig } from "../../features/light/rig.ts";
import { WERKSTATT } from "../../features/light/rooms.ts";
import { createLibrary } from "../../materials/library.ts";
import { measure } from "../../render/measure.ts";
import { exposePage } from "../../render/pageHook.ts";
import { createPipeline, type Pipeline } from "../../render/pipeline.ts";
import { isQualityName, QUALITY } from "../../render/quality.ts";
import { createRenderer, setOutputSize } from "../../render/renderer.ts";
import { createCharacterRig, figureSchema } from "../../world/characterRig.ts";
import lioSpec from "../../../world3d/figuren/lio.json";
import { createPoser, findState, loadAsset } from "../asset.ts";
import { readViewer } from "../options.ts";
import { createDust, createOutside } from "./outside.ts";

type V3 = [number, number, number];
/** Standard ist die Kamera aus dem Grundriss. Alles andere liegt in ihrem Dreh- und Zoombereich, außer den Nahaufnahmen. */
const VIEWS: Record<string, { from: V3; to: V3; fov: number }> = {
  standard: { from: [4.8, 2.5, 11.3], to: [4.8, 1.75, 1.5], fov: 34 },
  nah: { from: [5.2, 1.7, 5.75], to: [6.5, 1.28, 0.7], fov: 34 },
  gegenlicht: { from: [6.75, 0.42, 3.45], to: [5.85, 1.78, 0.6], fov: 46 },
  rechts: { from: [8.35, 1.15, 3.55], to: [5.75, 1.62, 0.6], fov: 42 },
  presse: { from: [6.2, 1.9, 3.1], to: [7.1, 1.55, 0.6], fov: 34 },
  weitwinkel: { from: [6.3, 1.5, 6.6], to: [6.35, 1.75, 0.4], fov: 40 },
  makro: { from: [6.95, 1.75, 1.75], to: [7.42, 1.62, 0.75], fov: 30 },
  lio: { from: [6.35, 1.62, 3.5], to: [6.05, 1.18, 1.3], fov: 30 },
  boden: { from: [6.2, 0.62, 3.4], to: [7, 0.25, 0.8], fov: 38 },
  wand: { from: [6.4, 2.6, 2.2], to: [5.9, 3.0, 0], fov: 40 },
};

/** Läuft je Bild vor dem Zeichnen. Was es zurückgibt, läuft danach. */
export type StilprobeHook = (view: { pipeline: Pipeline; camera: PerspectiveCamera }) => (dtSec: number) => (() => void) | undefined;

async function start(hook?: StilprobeHook) {
  const query = new URLSearchParams(location.search), canvas = document.getElementById("view") as HTMLCanvasElement, name = query.get("quality") ?? "hoch", ui = query.get("ui") !== "0";
  if (!isQualityName(name)) throw new Error(`Unbekannte Stufe: ${name}`);
  const quality = QUALITY[name], { renderer, info } = await createRenderer({ canvas, forceWebGL: query.get("backend") === "webgl" });
  if (query.get("tm") === "agx") renderer.toneMapping = AgXToneMapping;
  const scene = new Scene(), rig = createRoomRig(WERKSTATT, quality.sunShadow.size);
  scene.background = new Color(0x120b10);
  for (const l of new Set([...rig.room, ...rig.figures])) scene.add(l, ...("target" in l ? [l.target as never] : []));

  // Wie im Spiel: Raum und Figuren haben je eine Bibliothek mit eigenen Lichtern.
  const roomLibrary = createLibrary({ lights: lightsNode([...rig.room]) }), figureLibrary = createLibrary({ lights: lightsNode(rig.figures) });
  const [hull, press, lio] = await Promise.all([loadAsset("stilprobe", roomLibrary), loadAsset("siegelpresse", roomLibrary), loadAsset("lio", figureLibrary)]);
  press.root.position.set(7, 0, 0.6);
  lio.root.position.set(5.82, 0, 1.35);
  lio.root.rotation.y = (Number(query.get("yaw") ?? 28) * Math.PI) / 180;
  const outside = createOutside(), dust = createDust((rig.sun as DirectionalLight));
  scene.add(hull.root, press.root, lio.root, outside, dust.mesh);

  const guests = await Promise.all((query.get("with") ?? "").split(";").filter(Boolean).map(async (text) => {
    const [id, place = ""] = text.split("@"), [x, z, turn = 0, y = 0] = place.split(",").map(Number);
    if (![x, z, turn, y].every(Number.isFinite)) throw new Error(`with=${text}: erwartet <asset>@x,z[,Grad[,Höhe]]`);
    const guest = await loadAsset(id, roomLibrary);
    guest.root.position.set(x, y, z);
    guest.root.rotation.y = (turn * Math.PI) / 180;
    scene.add(guest.root);
    return guest.root;
  }));
  for (const name of (query.get("hide") ?? "").split(",").filter(Boolean)) {
    const found = { siegelpresse: press, lio }[name];
    if (!found) throw new Error(`hide=${name}: Es gibt siegelpresse und lio`);
    found.root.visible = false;
  }

  const state = query.get("state") ?? "start", source = await findState("siegelpresse", state), pressOptions = readViewer(`asset=siegelpresse&state=${encodeURIComponent(state)}`), posePress = createPoser(press, roomLibrary);
  const figure = createCharacterRig(lio.root, lio.clips, figureSchema.parse(lioSpec)), gaze = new Vector3(7.5, 1.6, 2.1);
  let seconds = 0, frozen = false;
  const pose = (dt: number) => { posePress(pressOptions, seconds, source); dust.clock.value = seconds; figure.update(dt); };
  const restart = () => { figure.play("idle", { fade: 0, restart: true }); figure.lookAt(gaze); figure.settle(); for (let i = 0; i < 90; i++) figure.update(1 / 60); };
  restart();
  pose(0);

  scene.updateMatrixWorld(true);
  const moving = [press.root, lio.root, dust.mesh, ...guests], shown = moving.map((o) => o.visible);
  for (const o of moving) o.visible = false;
  scene.environment = new PMREMGenerator(renderer).fromScene(scene, 0, 0.05, 40, { size: 256, position: new Vector3(...WERKSTATT.environment.from) }).texture;
  moving.forEach((o, i) => { o.visible = shown[i]; });
  scene.environmentIntensity = WERKSTATT.environment.intensity;

  const camera = new PerspectiveCamera(34, 16 / 9, 0.05, 60), controls = ui ? new OrbitControls(camera, canvas) : undefined;
  const setView = (view: string) => {
    const v = VIEWS[view];
    if (!v) throw new Error(`Unbekannte Ansicht: ${view}`);
    camera.position.set(...v.from); camera.fov = v.fov; camera.updateProjectionMatrix(); camera.lookAt(...v.to);
    controls?.target.set(...v.to);
  };
  const output: [number, number] = [0, 0];
  const resize = () => { output[0] = Number(query.get("width")) || canvas.clientWidth; output[1] = Number(query.get("height")) || canvas.clientHeight; setOutputSize(renderer, ...output); camera.aspect = output[0] / output[1]; camera.updateProjectionMatrix(); };
  resize();
  window.addEventListener("resize", resize);
  setView(query.get("view") ?? "standard");

  const pipeline = createPipeline({ renderer, scene, camera, quality, sun: rig.sun as DirectionalLight }), p = WERKSTATT.picture;
  pipeline.controls.exposure.value = p.exposure; pipeline.controls.bloomStrength.value = p.bloom; pipeline.controls.godrayStrength.value = p.godrays; pipeline.controls.godrayColor.value.set(p.haze);
  pipeline.controls.vignette.value = p.vignette; pipeline.controls.aoStrength.value = p.occlusion;

  const before = hook?.({ pipeline, camera });
  let running = true, last = performance.now();
  const frame = (ms: number) => { const dt = frozen ? 0 : Math.min(0.1, ms / 1000); seconds += dt; pose(dt); controls?.update(); const after = before?.(dt); pipeline.render(); after?.(); };
  for (let i = 0; i < 4; i++) { frame(16); await new Promise(requestAnimationFrame); }
  const loop = (now: number) => { if (!running) return; frame(now - last); last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return {
    info, output, setView, quality: name,
    setTime(s: number) { seconds = s; frozen = true; restart(); },
    async measure(o: Parameters<typeof measure>[2]) { running = false; await new Promise(requestAnimationFrame); return measure(renderer, frame, o); },
  };
}

export const run = (): void => runStilprobe();

export function runStilprobe(hook?: StilprobeHook): void {
  let app: Awaited<ReturnType<typeof start>> | undefined;
  const ready = start(hook).then((a) => { app = a; }, (e: unknown) => { document.getElementById("info")!.textContent = `Fehler: ${e instanceof Error ? e.message : String(e)}`; throw e; });
  const need = () => { if (!app) throw new Error("Seite ist noch nicht bereit"); return app; };
  exposePage({
    ready, views: Object.keys(VIEWS),
    info: () => ({ ...need().info, output: need().output, quality: need().quality }),
    setView: (v) => need().setView(v), setTime: (s) => need().setTime(s),
    async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); },
    measure: (o) => need().measure(o),
  });
}
