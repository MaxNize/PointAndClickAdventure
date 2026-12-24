// Baut Welt, Eingabe und Bildschleife zusammen. React kommt erst danach dazu und zeichnet nur die Oberfläche darüber.
import { Color, PerspectiveCamera, Scene, type Vector3 } from "three/webgpu";
import built, { lights } from "virtual:built-assets";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { createPick, type PickAt } from "../input/pick.ts";
import { STAGES } from "../materials/night.ts";
import { setPatterns } from "../materials/patterns.ts";
import { loadLights } from "../render/baked/loadLights.ts";
import { NEUTRAL } from "../render/grade.ts";
import { createHighlight, type Highlight } from "../render/highlight.ts";
import type { FrameMeter } from "../render/frameMeter.ts";
import { createPipeline } from "../render/pipeline.ts";
import { setShadowCache, withoutShadowCache } from "../render/shadowCache.ts";
import { createRenderer, setOutputSize, type RendererInfo } from "../render/renderer.ts";
import { createActors, type Actors } from "../world/actors.ts";
import { loadBuilt, loadGlb } from "../world/assets.ts";
import type { FrameTime, SceneEvents, ViewState, WorldContext } from "../world/context.ts";
import { startFeatures } from "../world/features.ts";
import { createStage } from "../world/stage.ts";
import { createTransit, type Transit } from "../world/transit.ts";
import { createViewCamera, goalAt, lifted } from "../world/viewCamera.ts";
import { createWarmup, type Warmup } from "../world/warmup.ts";
import { warmPass } from "../world/warmPass.ts";
import { visibleMeshes } from "../ui/hover/parts.ts";
import { warmUp } from "../ui/warmUp.ts";
import { watchCanvasSize } from "./canvasSize.ts";
import type { GameContent } from "./content.ts";
import { keepDisplay } from "./displayStore.ts";
import { createFrameGate } from "./frameGate.ts";
import { outputSize, qualityOf } from "./graphics.ts";
import { applyGraphics, createCalm, type Rebuild } from "./graphicsControl.ts";
import { browserStorage, createGraphicsStore } from "./graphicsStore.ts";
import { trackInteractions } from "./interactions.ts";
import { createContactLight } from "./contactLight.ts";
import { createLightShafts } from "./lightShafts.ts";
import type { GameOptions } from "./options.ts";
import { createRuntimeHost } from "./runtimeHost.ts";
import { createSettings } from "./settings.ts";

export type Game = {
  ctx: WorldContext;
  info: RendererInfo;
  output(): [number, number];
  /** Baut die Bildkette nach einer Änderung der Grafik gerade um? Für das Grafikmenü. */
  rebuild: Rebuild;
  actors: Actors;
  transit: Transit;
  /** Welche Räume schon bereit sind. Nach dem Start fehlen noch alle bis auf den ersten. */
  warmup: Warmup;
  /** Erfüllt, wenn der Browser die Verläufe der Oberfläche übersetzt hat (ui/warmUp.ts), auch nach einem Fehler */
  surface: Promise<void>;
  pickAt: PickAt;
  /** Saum um ein Ziel, gesteuert von src/ui/hover */
  highlight: Highlight;
  /** Weltpunkt → Punkt im Fenster, `undefined` hinter der Kamera */
  toScreen(world: Vector3): { x: number; y: number } | undefined;
  /** Ruft `listener` nach jedem Bild, wenn alle Lagen feststehen */
  onFrame(listener: (t: FrameTime) => void): () => void;
  /** Hängt die Messung der Leistungsanzeige um jedes gezeichnete Bild. Gibt eine Funktion zum Abhängen zurück. */
  setMeter(meter: FrameMeter): () => void;
  /** Feste Ansicht für Bilder: gilt vor den Paketen, damit auch deren eigene Durchgänge sie sehen, und noch einmal danach. */
  setShot(look: (() => void) | undefined): void;
  /** Startet das Kapitel. Einmal aufrufen, wenn die Oberfläche hängt. */
  begin(): void;
  /** Hält Szene und Spiel an und stellt die Szenenzeit, `undefined` lässt sie weiterlaufen. Für Bilder. */
  freeze(time: number | undefined): void;
  /** Rechnet genau ein Bild mit fester Zeit, bei angehaltener Schleife. Für Bilder. */
  step(dtSec: number): void;
};

/** Nach einer Pause des Browsers (Tab im Hintergrund) rechnet die Darstellung höchstens so viel nach. Der Kern bekommt die volle Zeit. */
const MAX_STEP = 0.1;

export async function startGame(canvas: HTMLCanvasElement, { content, worlds, figures: specs, nightLook, looks }: GameContent, options: GameOptions, onProgress: (share: number, text: string) => void = () => {}): Promise<Game> {
  const { game } = content;
  if (!game) throw new Error("content.game-missing: game.json fehlt");
  const startRoom = options.room ?? game.startRoom;
  if (!content.rooms.has(startRoom)) throw new Error(`Raum „${startRoom}“ gibt es nicht. Es gibt: ${[...content.rooms.keys()].join(", ")}`);
  const spawn = startRoom === game.startRoom ? game.startSpawn : Object.keys(content.rooms.get(startRoom)!.def.spawns)[0]!;
  const host = createRuntimeHost(createRuntime(content, { room: startRoom, spawn }));
  const { runtime } = host;
  for (const f of options.flags) runtime.setFlag(f);
  for (const item of options.items) runtime.runEffects([{ type: "addItem", item }]);

  const area = watchCanvasSize(canvas);
  onProgress(0.1, "Die Lampen werden angezündet");
  const { renderer, info } = await createRenderer({ canvas, forceWebGL: options.forceWebGL, dithering: options.dithering });
  setPatterns(options.patterns);
  setShadowCache(!options.freshShadows);
  // WebGL2 rechnet langsamer, dort beginnt es ohne eigene Wahl in Mittel.
  const graphics = createGraphicsStore({ storage: browserStorage(), address: options.graphics, fallback: info.backend === "webgl" ? "mittel" : "hoch" }), settings = createSettings({}, graphics);
  keepDisplay(settings, browserStorage(), { ...(options.figures ? { figures: options.figures } : {}), ...(options.meter === undefined ? {} : { meter: options.meter }) });
  const events = createEventBus<SceneEvents>();
  const scene = new Scene();
  scene.background = new Color(0x120b10);
  const camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), view = createViewCamera(camera);

  const figures = [...content.characters.keys()], items = [...content.items.keys()];
  const ids = [...[...worlds.values()].flatMap((w) => [...w.assets.map((a) => a.id), `${w.id}-huelle`]), ...figures, ...items], total = new Set(ids.filter((id) => built.includes(id))).size;
  let loaded = 0;
  onProgress(0.25, "Die Exponate werden aufgestellt");
  const baked = loadLights(options.oldLight ? {} : lights);
  const assets = await loadBuilt(ids, built, async (url) => { const asset = await loadGlb(url); onProgress(0.25 + (0.4 * ++loaded) / total, "Die Exponate werden aufgestellt"); return asset; });
  onProgress(0.65, "Die Räume werden eingerichtet");
  await new Promise(requestAnimationFrame);
  const stage = createStage({ scene, content, worlds, assets, looks: options.change?.at === "aus" ? new Map() : looks, onHit: (hit) => events.emit("phaseHit", hit) });
  const figureSpecs = options.oldLiquids ? new Map([...specs].map(([id, spec]) => [id, { ...spec, liquids: undefined }])) : specs;
  const actors = createActors({ host, stage, events, assets, figures: figureSpecs, nightLook, camera });
  const dressFigures = () => actors.setLook(settings.values.figures);
  if (options.stage) actors.fixStage(STAGES.indexOf(options.stage));
  dressFigures();
  settings.subscribe(dressFigures);
  const transit = createTransit({ host, stage, actors, camera, view, events, ready: (room) => warmup.ready(room) });
  const viewState: ViewState = { focusDistance: 9, blur: 0, exposure: 1, light: 1, letterbox: 0, sway: NEUTRAL.sway };
  const pipeline = createPipeline({ renderer, scene, camera, quality: qualityOf(graphics.values, options.antialias), noTemporal: options.antialias === "aus", ...(options.mood === "aus" && { grade: false }), calm: createCalm({ runtime, transit, camera }) });
  const lightShafts = createLightShafts(stage, pipeline), contactLight = createContactLight(stage, pipeline), highlight = createHighlight({ renderer, camera, pipeline });
  const ctx: WorldContext = { host, stage, scene, camera, renderer, pipeline, settings, events, view: viewState, actor: actors.view, baked: await baked };
  const interactions = trackInteractions(host, events, actors.faceTarget);

  await area.ready;
  let output: [number, number] = [0, 0], resized = false;
  const resize = () => {
    resized = false;
    output = outputSize(area.now, graphics.values.output);
    setOutputSize(renderer, ...output);
    view.resize(area.now[0] / area.now[1]);
  };
  resize();

  const goal = () => lifted(goalAt(stage.active.frame, stage.active.world, [runtime.state.player.x, runtime.state.player.y]), camera.aspect);
  let shownRoom = runtime.state.room, time = 0;
  stage.setActive(shownRoom);
  if (options.change && options.change.at !== "aus") stage.active.changes.force(options.change.id, options.change.at);
  stage.show([shownRoom]);
  stage.sync(runtime.state, { snap: true });
  for (const id of stage.rooms.keys()) actors.reset(id, { player: id === shownRoom });
  actors.refresh();
  view.snap(goal());

  runtime.events.on("roomEntered", ({ room }) => {
    if (room !== shownRoom) { const from = shownRoom; shownRoom = room; warmup.first(room); transit.start(from, room); return; }
    stage.sync(runtime.state, { snap: true, room });
    actors.reset(room, { player: true });
    actors.refresh();
  });
  const sync = () => stage.sync(runtime.state);
  runtime.events.on("flagChanged", sync);
  runtime.events.on("inventoryChanged", sync);
  // Raumteile dürfen auf eine laufende Zwischensequenz hören (`szene.<id>`), z. B. die Sitze beim Applaus.
  runtime.events.on("cutsceneStarted", sync);
  runtime.events.on("cutsceneEnded", sync);

  view.update(0);
  highlight.set({ meshes: visibleMeshes(stage.active.group).slice(0, 1) });
  // Die Pakete davor, damit ihre Lichter und Programme schon dabei sind.
  const features = startFeatures(ctx);
  const rebuild = applyGraphics({ graphics, pipeline, lamps: stage.lamps, resize: () => { resized = true; }, antialias: options.antialias });
  // Bis zum Ende des Aufwärmens darf nichts zeichnen, sonst baut three die Programme nacheinander statt im Hintergrund.
  /** Zeigt für ein Bild auch `room`, damit Effekte und Schatten seine Programme bauen. Das Spiel übermalt es sofort. */
  const preview = (room: string) => {
    const shown = [...stage.rooms.values()].filter((r) => r.group.visible).map((r) => r.id);
    stage.show([...shown, room], { all: true });
    actors.refresh();
    features.update({ dt: 0, time });
    pipeline.render();
    stage.show(shown);
    actors.refresh();
  };
  const turns: (() => void)[] = [], previews: { room: string; done(): void }[] = [];
  // Zugleich mit dem Startraum: Das Übersetzen der Oberfläche hält das Bild an, und hier stört das niemanden.
  const surface = options.ui ? warmUp(ctx).catch((e: unknown) => console.warn(`ui.warm-up-failed: Beim ersten Öffnen kann das Bild kurz stehen: ${String(e)}`)) : Promise.resolve();
  const warmup = await createWarmup({
    stage, order: [shownRoom, ...[...stage.rooms.keys()].filter((id) => id !== shownRoom)], ...warmPass(renderer, () => pipeline.scenePass),
    warmed: features.warmed, turn: () => new Promise((go) => turns.push(go)),
    reveal: (room) => new Promise((done) => previews.push({ room, done })),
  }, (share) => onProgress(0.7 + 0.25 * share, "Das Licht wird eingestellt"));
  warmup.after(surface);
  // Mindestens zwei Bilder, dazu so viele, bis der Kantenfilter übersetzt und sein Verlauf gefüllt ist.
  // Im ersten zeichnen auch dunkle Lampen ihre Schattenkarte: Den Startraum wärmt sonst niemand mit Schatten auf.
  for (let i = 0; i < 2 || !pipeline.smoothed; i++) { highlight.update(1); features.update({ dt: 0, time: 0 }); if (i) pipeline.render(); else withoutShadowCache(() => pipeline.render()); await new Promise(requestAnimationFrame); }
  highlight.set(undefined);
  highlight.update(1);

  const listeners = new Set<(t: FrameTime) => void>();
  let frozen = false, started = false;
  let shot: (() => void) | undefined;
  const frame = (dtSec: number, coreMs: number) => {
    if (area.settle() || resized) resize();
    // Während einer Fahrt übersetzt nichts, sonst stockte sie. Vor der verschlossenen Tür schon.
    const calm = () => !transit.active || transit.waiting;
    if (calm()) for (const { room, done } of previews.splice(0)) { preview(room); done(); }
    if (started) host.frame(coreMs);
    interactions.check();
    time += dtSec;
    transit.update(dtSec);
    actors.update(dtSec);
    stage.update(dtSec, time);
    if (!transit.active) view.follow(goal());
    view.update(dtSec);
    transit.applyCamera();
    shot?.();
    const t: FrameTime = { dt: dtSec, time };
    features.update(t);
    shot?.();
    camera.updateMatrixWorld();
    lightShafts(dtSec);
    contactLight(dtSec);
    pipeline.controls.exposure.value = viewState.exposure * viewState.light;
    pipeline.controls.focusDistance.value = viewState.focusDistance;
    pipeline.controls.blur.value = viewState.blur;
    for (const listener of listeners) listener(t);
    highlight.update(dtSec);
    pipeline.render();
    if (calm()) for (const go of turns.splice(0)) go();
  };
  const gate = createFrameGate(performance.now());
  let meter: FrameMeter | undefined;
  const loop = (now: number) => {
    const ms = gate.tick(now, graphics.values.fps);
    if (ms !== undefined) {
      meter?.begin(ms);
      if (frozen) frame(0, 0); else frame(Math.min(MAX_STEP, ms / 1000), ms);
      meter?.end();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  const point = camera.position.clone();
  return {
    ctx, info, actors, transit, warmup, surface, highlight, rebuild, output: () => output,
    pickAt: createPick({
      camera, rect: () => canvas.getBoundingClientRect(), room: () => ({ frame: stage.active.frame, height: stage.active.world.frame.height, annex: stage.active.world.annex }),
      actors: actors.targets, hotspots: () => stage.active.targets,
    }),
    toScreen(world) {
      point.copy(world).project(camera);
      if (point.z > 1 || point.z < -1) return undefined;
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((point.x + 1) / 2) * r.width, y: r.top + ((1 - point.y) / 2) * r.height };
    },
    onFrame(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
    setMeter(next) { meter = next; return () => { if (meter === next) meter = undefined; }; },
    setShot(look) { shot = look; },
    begin() {
      if (started) return;
      started = true;
      if (!options.room) runtime.start();
    },
    freeze(at) { frozen = at !== undefined; if (at !== undefined) frame(Math.max(0, at - time), 0); },
    step: (dtSec) => frame(dtSec, dtSec * 1000),
  };
}
