// Asset-Betrachter. Mit `scene=<name>` läuft stattdessen eine feste Szene aus `scenes/`. Alles steht in der Adresse (options.ts), dazu ein kleines Bedienfeld und Drehen mit der Maus.
import { BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments, PerspectiveCamera, type Box3 } from "three/webgpu";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createLibrary } from "../materials/library.ts";
import { exposePage } from "../render/pageHook.ts";
import { createPipeline } from "../render/pipeline.ts";
import { QUALITY, type Quality } from "../render/quality.ts";
import { createRenderer, setOutputSize, type RendererInfo } from "../render/renderer.ts";
import { createPoser, findState, inspect, listStates, loadAsset, type StateSource } from "./asset.ts";
import { loadOriginal } from "./original.ts";
import { readViewer, VIEWS, withCell, type ViewerOptions } from "./options.ts";
import { showPanel } from "./panel.ts";
import { aim, createStage } from "./stage.ts";
import { mountDeviceLost } from "../ui/loss/standalone.tsx";

mountDeviceLost();

/** Für Bilder: volle Auflösung, volle Verdeckung, keine Lichtbahnen. `quality=hoch` zeigt es wie im Spiel. */
const PICTURE: Quality = { ...QUALITY.ultra, renderScale: 1, antialias: "traa", godrays: null, ssr: false, dof: false };

/** Zollstock links neben dem Asset, Striche alle 10 cm, lange Striche alle halben Meter. */
function ruler(box: Box3): LineSegments {
  const x = box.min.x - 0.05, z = box.max.z, top = Math.ceil(box.max.y * 10) / 10, points = [x, 0, z, x, top, z];
  for (let i = 0; i <= Math.round(top * 10); i++) points.push(x, i / 10, z, x - (i % 5 ? 0.02 : 0.05), i / 10, z);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(points, 3));
  return new LineSegments(g, new LineBasicMaterial({ color: 0xffcf6b }));
}

async function start() {
  let search = location.search, options = readViewer(search);
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const { renderer, info } = await createRenderer({ canvas, forceWebGL: options.webgl });
  const library = createLibrary(), asset = await loadAsset(options.asset, library), box = asset.box(), stage = createStage(renderer, box, asset.names.includes("hips"));
  const pose = createPoser(asset, library), camera = new PerspectiveCamera(options.fov, 1, 0.01, 80), scale = ruler(box);
  stage.scene.add(asset.root, scale);
  const pipeline = createPipeline({ renderer, scene: stage.scene, camera, quality: options.quality === "bild" ? PICTURE : QUALITY[options.quality] });
  const controls = options.ui ? new OrbitControls(camera, canvas) : undefined;
  let seconds = 0, frozen = false, state: StateSource | undefined, reset = () => {};
  const output: [number, number] = [0, 0];

  const resize = () => {
    output[0] = canvas.clientWidth; output[1] = canvas.clientHeight;
    setOutputSize(renderer, ...output);
    camera.aspect = output[0] / output[1];
    camera.updateProjectionMatrix();
  };
  const look = (turn = 0) => { const target = aim(camera, options.focus ? asset.box(asset.node(options.focus)) : box, options, turn); controls?.target.copy(target); };
  /** Übernimmt eine neue Adresse. Material, Renderer und Asset bleiben. */
  const configure = async (next: string) => {
    const o = readViewer(next);
    if (o.asset !== options.asset || o.quality !== options.quality || o.webgl !== options.webgl) throw new Error("asset, quality und backend gehören in die Grundadresse, nicht in eine Zelle");
    state = o.state ? await findState(o.asset, o.state) : undefined;
    search = next; options = o;
    reset();
    pose(options, options.time ?? seconds, state);
    asset.look?.set(options.dressed);
    reset = inspect(asset, options.wire, options.channel);
    stage.setLight(options.light, options.floor);
    scale.visible = options.ruler;
    look();
    document.getElementById("original")!.replaceChildren(...(options.svg && options.ui ? [await loadOriginal(options)] : []));
  };
  resize();
  window.addEventListener("resize", resize);
  await configure(search);
  if (options.ui) showPanel(asset, options, await listStates(asset), (key, value) => {
    const q = new URLSearchParams(search);
    if (value === null) q.delete(key); else q.set(key, value);
    history.replaceState(null, "", `?${q}`);
    void configure(q.toString()).catch(fail);
  });

  let last = performance.now();
  const frame = (now: number) => {
    if (!frozen) seconds += Math.min(0.1, (now - last) / 1000);
    last = now;
    pose(options, options.time ?? seconds, state);
    if (options.turn) look(seconds * 0.5); else controls?.update();
    pipeline.render();
    requestAnimationFrame(frame);
  };
  for (let i = 0; i < 3 || !pipeline.smoothed; i++) { pipeline.render(); await new Promise(requestAnimationFrame); }
  requestAnimationFrame(frame);
  return { info, output, setTime(s: number) { seconds = s; frozen = true; }, cell: (text: string) => configure(withCell(search0, text)) };
}
const search0 = location.search;

type App = { info: RendererInfo; output: [number, number]; setTime(s: number): void; cell(text: string): Promise<void> };
let app: App | undefined;
const fail = (e: unknown) => { document.getElementById("info")!.textContent = `Fehler: ${e instanceof Error ? e.message : String(e)}`; throw e; };
const need = (): App => { if (!app) throw new Error("Seite ist noch nicht bereit"); return app; };

/** Für tools/shots/sheet.mjs. */
declare global { interface Window { __viewer?: { cell(text: string): Promise<void>; original(svg: string, hide: string[]): Promise<string> } } }

function runViewer() {
  exposePage({
    ready: start().then((a) => { app = a; }).catch(fail), views: VIEWS,
    info: () => ({ ...need().info, output: need().output }),
    setView: (name) => { need().cell(name).catch(fail); },
    setTime: (s) => need().setTime(s),
    async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); },
  });
  window.__viewer = {
    cell: (text) => need().cell(text),
    original: async (svg, svghide) => new XMLSerializer().serializeToString(await loadOriginal({ svg, svghide } as ViewerOptions)),
  };
}

const scenes = import.meta.glob<{ run(): void }>("./scenes/{stilprobe,stimmung,fluessigkeit,figur,bogen,gang,laufwerk,aufloesung}.ts"), wanted = new URLSearchParams(location.search).get("scene");
if (wanted === null) runViewer();
else {
  const load = scenes[`./scenes/${wanted}.ts`];
  if (!load) fail(new Error(`Keine Szene „${wanted}“. Es gibt: ${Object.keys(scenes).map((k) => k.slice(9, -3)).join(", ")}`));
  else (await load()).run();
}
