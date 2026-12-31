// Baut Welt, Eingabe und Bildschleife zusammen. React kommt erst danach dazu und zeichnet nur die Oberfläche darüber.
import { Color, PerspectiveCamera, Scene } from "three/webgpu";
import built, { lights } from "virtual:built-assets";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { createPick, createToScreen, shownHotspots } from "../input/pick.ts";
import { STAGES } from "../materials/night.ts";
import { setPatterns } from "../materials/patterns.ts";
import { NEUTRAL } from "../render/grade.ts";
import { deviceLoss } from "../render/deviceLoss.ts";
import { createHighlight } from "../render/highlight.ts";
import type { FrameMeter } from "../render/frameMeter.ts";
import { ownPicture } from "../render/ownPicture.ts"; import { createPipeline } from "../render/pipeline.ts";
import { setShadowCache, withoutShadowCache } from "../render/shadowCache.ts";
import { createRenderer, setOutputSize } from "../render/renderer.ts";
import { createActors } from "../world/actors.ts";
import type { FrameTime, SceneEvents, ViewState, WorldContext } from "../world/context.ts";
import { startFeatures } from "../world/features.ts";
import { clearHeight } from "../world/roomShape.ts";
import { createRoomExit } from "../world/roomExit.ts";
import { createStage } from "../world/stage.ts"; import { createLeap } from "../world/leap.ts";
import { createTravel } from "../world/travel.ts";
import { createViewCamera, goalAt, lifted } from "../world/viewCamera.ts";
import { createWarmup } from "../world/warmup.ts";
import { warmPass } from "../world/warmPass.ts";
import { visibleMeshes } from "../ui/hover/parts.ts";
import { startSurface } from "../ui/warmUp.ts";
import { createAfterBook } from "./afterBook.ts"; import { restBehindTitle } from "./behindTitle.ts"; import { placeOfStart, setBeginning, startsAnew } from "./beginning.ts"; import { watchCanvasSize } from "./canvasSize.ts";
import type { GameContent } from "./content.ts";
import { keepDisplay } from "./displayStore.ts";
import { keepPlayerDressed } from "./dressPlayer.ts";
import { createTimingPace } from "@engine/render/Timing/pace.ts"; import { runFrames } from "./frameLoop.ts";
import type { Game } from "./game.ts";
import { outputSize, qualityOf } from "./graphics.ts";
import { applyGraphics, createCalm } from "./graphicsControl.ts";
import { browserStorage, createGraphicsStore } from "./graphicsStore.ts";
import { createHeldPlaces } from "../world/held.ts"; import { trackInteractions } from "./interactions.ts";
import { createContactLight } from "./contactLight.ts";
import { createFloorMirror } from "./floorMirror.ts";
import { createLightShafts } from "./lightShafts.ts";
import { createPreviews } from "./previews.ts";
import type { GameOptions } from "./options.ts";
import type { PlayerStore } from "./playerStore.ts";
import { createRoomFiles } from "./roomFiles.ts";
import { sliceOf, startRooms } from "./rooms.ts";
import { createRuntimeHost } from "./runtimeHost.ts";
import { createSettings } from "./settings.ts";
import { setViewControls } from "./viewControls.ts";

export type { Game } from "./game.ts";

/** Nach einem langen Bild rechnet die Darstellung höchstens so viel nach. Der Kern bekommt bis zu 10 s (runtimeHost.ts). */
const MAX_STEP = 0.1;

export async function startGame(canvas: HTMLCanvasElement, { content, variants, worlds, lit, palettes, figures: specs, nightLook, looks, stuffs, layer, drawings }: GameContent, options: GameOptions, player: PlayerStore, onProgress: (share: number, text: string) => void = () => {}): Promise<Game> {
  const startAt = placeOfStart(content, options), startRoom = startAt.room;
  const host = createRuntimeHost(createRuntime(variants.get(player.value)!, startAt));
  const { runtime } = host, pace = createTimingPace({ runtime, held: () => host.held });
  setBeginning(runtime, options, layer);

  const area = watchCanvasSize(canvas);
  onProgress(0.1, "Die Lampen werden angezündet");
  const { renderer, info } = await createRenderer({ canvas, forceWebGL: options.forceWebGL, dithering: options.dithering, calm: options.calm });
  setPatterns(options.patterns);
  setShadowCache(!options.freshShadows);
  // Ohne eigene Wahl beginnt es in der Stufe, die zur Grafik passt (startPreset).
  const graphics = createGraphicsStore({ storage: browserStorage(), address: options.graphics, machine: { webgpu: info.backend === "webgpu", get gpu() { return info.gpu; } } }), settings = createSettings({}, graphics);
  keepDisplay(settings, browserStorage(), { ...(options.figures ? { figures: options.figures } : {}), ...(options.meter === undefined ? {} : { meter: options.meter }) });
  const events = createEventBus<SceneEvents>();
  const scene = new Scene();
  scene.background = new Color(0x120b10);
  const camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), view = createViewCamera(camera);

  const files = createRoomFiles({ content, worlds, built, lit, palettes, lights: options.oldLight ? {} : lights, models: graphics.values.models });
  onProgress(0.25, "Die Exponate werden aufgestellt");
  const { assets, baked } = await files.start(startRoom, [...variants.keys()], (share) => onProgress(0.25 + 0.4 * share, "Die Exponate werden aufgestellt"));
  onProgress(0.65, "Die Räume werden eingerichtet");
  await new Promise(requestAnimationFrame);
  const stage = createStage({ scene, content, worlds, assets, rooms: [startRoom], looks: options.change?.at === "aus" ? new Map() : looks, stuffs, bakedRoom: (room) => !options.oldLight && room in lights, onHit: (hit) => events.emit("phaseHit", hit) });
  const figureSpecs = options.oldLiquids ? new Map([...specs].map(([id, spec]) => [id, { ...spec, liquids: undefined }])) : specs;
  const actors = createActors({ host, stage, events, assets, players: [...variants.keys()], figures: figureSpecs, nightLook, camera });
  const dressFigures = () => actors.setLook(settings.values.figures);
  if (options.stage) actors.fixStage(STAGES.indexOf(options.stage));
  dressFigures(); settings.subscribe(dressFigures);
  keepPlayerDressed({ player, variants, runtime, actors });
  const viewState: ViewState = { focusDistance: 9, blur: 0, exposure: 1, light: 1, letterbox: 0, sway: NEUTRAL.sway };
  const transit = createTravel({ host, stage, actors, camera, view, events, ready: (room) => rooms.ready(room), look: viewState });
  const pipeline = createPipeline({ renderer, scene, camera, quality: qualityOf(graphics.values, options.antialias), noTemporal: options.antialias === "aus", ...(options.mood === "aus" && { grade: false }), calm: createCalm({ runtime, transit, camera }) });
  const lightShafts = createLightShafts(stage, pipeline), contactLight = createContactLight(stage, pipeline), floorMirror = createFloorMirror(stage, pipeline, actors.lagging), highlight = createHighlight({ renderer, camera, pipeline });
  const ctx: WorldContext = { host, stage, scene, camera, renderer, pipeline, settings, events, view: viewState, actor: actors.view, floors: floorMirror, held: createHeldPlaces(), baked, resumed: options.saved !== undefined };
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
    if (room !== shownRoom) { const from = shownRoom; shownRoom = room; void rooms.want(room); transit.start(from, room); return; }
    stage.sync(runtime.state, { snap: true, room });
    actors.reset(room, { player: true });
    actors.refresh();
  });
  const afterBook = createAfterBook(host, (state) => stage.sync(state)), sync = afterBook.changed;
  (["flagChanged", "inventoryChanged"] as const).forEach((change) => runtime.events.on(change, sync));
  stage.marks.onChange(() => { sync(); actors.refresh(); });
  // Raumteile dürfen auf eine laufende Zwischensequenz hören (`szene.<id>`), z. B. die Sitze beim Applaus. Ist sie übersprungen, steht am Ziel, was unterwegs ist, wie nach dem Laden (docs/vertrag/laufwerk.md).
  runtime.events.on("cutsceneStarted", sync);
  runtime.events.on("cutsceneEnded", ({ skipped }) => stage.sync(runtime.state, { arrive: skipped }));

  view.update(0);
  highlight.set({ meshes: visibleMeshes(stage.active.group).slice(0, 1) });
  // Die Pakete davor, damit ihre Lichter und Programme schon dabei sind.
  const features = startFeatures(ctx), exit = createRoomExit(stage, renderer, { features, actors, floorMirror, store: files.store });
  const rebuild = applyGraphics({ graphics, pipeline, lamps: stage.lamps, resize: () => { resized = true; }, antialias: options.antialias, newPass: exit.keeper.clear });
  // Bis zum Ende des Aufwärmens darf nichts zeichnen, sonst baut three die Programme nacheinander statt im Hintergrund.
  const previews = createPreviews({ renderer, stage, refresh: actors.refresh, draw() { features.update({ dt: 0, time }); floorMirror(); pipeline.render(); } });
  const turns: (() => void)[] = [];
  const { surface, bag } = startSurface(ctx, { ui: options.ui, drawings, built, opening: palettes.opening });
  const pass = warmPass(renderer, () => pipeline.scenePass), warmup = await createWarmup({
    stage, first: shownRoom, ...pass, warmed: features.warmed, reveal: previews.reveal, slice: () => sliceOf(transit),
  }, (share) => onProgress(0.7 + 0.25 * share, "Das Licht wird eingestellt"));
  baked.delete(startRoom); // liegt jetzt auf der Grafikkarte
  files.calmly(() => new Promise((go) => turns.push(go)));
  const rooms = startRooms({ ...files, content, built, baked, runtime, stage, actors, features, exit, warmup, newLamps: rebuild.newLamps, renderer, transit, rebuild, shown: () => shownRoom, limit: options.rooms }, turns);
  rooms.after(surface);
  await bag?.packed();
  floorMirror();
  // Mindestens zwei Bilder, dazu so viele, bis der Kantenfilter übersetzt und sein Verlauf gefüllt ist.
  // Im ersten zeichnen auch dunkle Lampen ihre Schattenkarte: Den Startraum wärmt sonst niemand mit Schatten auf.
  for (let i = 0; i < 2 || !pipeline.smoothed; i++) { highlight.update(1); features.update({ dt: 0, time: 0 }); if (i) pipeline.render(); else withoutShadowCache(() => pipeline.render()); await new Promise(requestAnimationFrame); }
  highlight.set(undefined); highlight.update(1);
  await pass.calm();

  const listeners = new Set<(t: FrameTime) => void>();
  const leap = createLeap(events); let frozen = false, started = false; const rest = restBehindTitle(options.title, rebuild, () => [graphics.values, player.value]);
  let shot: (() => void) | undefined;
  const frame = (dtSec: number, coreMs: number) => {
    if (area.settle() || resized) resize();
    if (rooms.calm) previews.run();
    if (started) pace.frame(coreMs, host.frame);
    interactions.check();
    time += dtSec;
    transit.update(dtSec);
    actors.update(dtSec);
    afterBook.update(dtSec); stage.update(dtSec, time);
    if (!transit.active) view.follow(goal());
    view.update(dtSec);
    transit.applyCamera();
    shot?.();
    const t: FrameTime = { dt: dtSec, time };
    features.update(t);
    shot?.();
    camera.updateMatrixWorld();
    const dt = dtSec + Math.max(transit.skipped, leap.take()); [lightShafts, contactLight].forEach((follow) => follow(dt));
    rest.next(); rest.draw(floorMirror);
    setViewControls(pipeline.controls, viewState, dtSec);
    for (const listener of listeners) listener(t);
    highlight.update(dtSec);
    rest.draw(pipeline.render);
    rooms.turn(dtSec);
  };
  let meter: FrameMeter | undefined; pace.watch();
  runFrames({
    limit: () => graphics.values.fps, stopped: () => deviceLoss.lost,
    draw(ms) {
      meter?.begin(ms);
      if (frozen) frame(0, 0); else frame(Math.min(MAX_STEP, ms / 1000), ms);
      meter?.end();
    },
  });

  return {
    ctx, info, pace, actors, transit, warmup: rooms, surface, bag, highlight, rebuild, player, output: () => output,
    pickAt: createPick({
      camera, rect: () => canvas.getBoundingClientRect(), room: () => ({ frame: stage.active.frame, height: clearHeight(stage.active.world.frame), annex: stage.active.world.annex }),
      actors: actors.targets, hotspots: () => shownHotspots(stage.active, runtime.state),
    }),
    toScreen: createToScreen(camera, () => canvas.getBoundingClientRect()),
    onFrame(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
    setMeter(next) { meter = next; return () => { if (meter === next) meter = undefined; }; },
    setShot(look) { shot = look; },
    begin() {
      if (started) return;
      started = true;
      player.lock();
      actors.keepPlayer();
      if (startsAnew(options)) runtime.start();
    },
    freeze(at) { frozen = at !== undefined; if (at !== undefined) frame(Math.max(0, at - time), 0); },
    step: ownPicture(renderer, (dtSec: number) => frame(dtSec, dtSec * 1000)),
  };
}
