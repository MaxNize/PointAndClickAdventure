// Das Spiel wie in src/app/startGame.ts, nur steht immer bloß ein Raum: Der nächste kommt mit allen Paketen, Figuren, Licht und
// Dateien, die Spielfigur geht hinüber, und der alte geht ganz. Im Spiel regelt das src/app/rooms.ts, hier geht es Schritt für Schritt.
import { PerspectiveCamera, Scene, type Mesh, type Object3D } from "three/webgpu";
import built, { lights } from "virtual:built-assets";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { loadGameContent } from "../src/app/content.ts";
import { createContactLight } from "../src/app/contactLight.ts";
import { createFloorMirror } from "../src/app/floorMirror.ts";
import { createLightShafts } from "../src/app/lightShafts.ts";
import { createPreviews } from "../src/app/previews.ts";
import { ownLights, prepareLight } from "../src/app/roomLight.ts";
import { createRuntimeHost } from "../src/app/runtimeHost.ts";
import { createSettings } from "../src/app/settings.ts";
import { loadLights } from "../src/render/baked/loadLights.ts";
import { NEUTRAL } from "../src/render/grade.ts";
import { createHighlight } from "../src/render/highlight.ts";
import { createPipeline } from "../src/render/pipeline.ts";
import { QUALITY } from "../src/render/quality.ts";
import { createRenderer, setOutputSize } from "../src/render/renderer.ts";
import { visibleMeshes } from "../src/ui/hover/parts.ts";
import { createActors } from "../src/world/actors.ts";
import { createAssetStore } from "../src/world/assetStore.ts";
import type { SceneEvents, ViewState, WorldContext } from "../src/world/context.ts";
import { doorBetween } from "../src/world/doors.ts";
import { startFeatures } from "../src/world/features.ts";
import { createHeldPlaces } from "../src/world/held.ts";
import { createRoomExit } from "../src/world/roomExit.ts";
import { createStage } from "../src/world/stage.ts";
import { createTravel } from "../src/world/travel.ts";
import { createViewCamera, goalAt, lifted } from "../src/world/viewCamera.ts";
import { countInstances, createWarmup, only } from "../src/world/warmup.ts";
import { warmPass } from "../src/world/warmPass.ts";
import { nextFrame } from "./frames.ts";
import { watchGpu } from "./liveGpu.ts";
import { watchHolders } from "./liveHolders.ts";

/** Schritt je Bild (s) und wie viele Bilder ein Raumwechsel höchstens braucht */
const STEP = 1 / 20, LONGEST = 1200;
const meshesIn = (root: Object3D): Mesh[] => { const out: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined) out.push(o as Mesh); }); return out; };
const nextTick = () => new Promise<void>((next) => setTimeout(next, 0));

/** `keep: false`: Gegenprobe, niemand hält die Programme fest */
export async function createRoomGame({ first, forceWebGL, keep = true }: { first: string; forceWebGL: boolean; keep?: boolean }) {
  const holders = watchHolders(), { content, variants, worlds, lit, figures, nightLook, looks } = loadGameContent(), players = [...variants.keys()];
  const { renderer } = await createRenderer({ canvas: document.createElement("canvas"), forceWebGL }), gpu = watchGpu(renderer);
  setOutputSize(renderer, 640, 360);
  const host = createRuntimeHost(createRuntime(content, { room: first, spawn: Object.keys(content.rooms.get(first)!.def.spawns)[0]! })), { runtime } = host, settings = createSettings(), events = createEventBus<SceneEvents>();
  holders.listen(runtime.events, "on"); holders.listen(events, "on"); holders.listen(settings, "subscribe"); holders.listen(settings.graphics, "subscribe"); holders.listen(host, "onHeld", "onCommand");

  const store = createAssetStore(built), never = new AbortController().signal, own = ownLights(lights, lit);
  const wantRoom = (id: string) => {
    const { characters = [], items = [] } = content.rooms.get(id)!.def;
    return store.want(id, [`${id}-huelle`, ...worlds.get(id)!.assets.map((a) => a.id), ...characters.map((c) => c.character), ...items.map((i) => i.item)], never);
  };
  const lightOf = (id: string) => Object.fromEntries(Object.entries(own).filter(([room]) => room === id));
  const baked = await prepareLight(lit, lightOf(first)), assets = new Map([...(await store.want("spielfiguren", players, never)), ...(await wantRoom(first))]);

  const scene = new Scene(), camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), view = createViewCamera(camera);
  const stage = createStage({ scene, content, worlds, assets, rooms: [first], looks, bakedRoom: (room) => room in lights, onHit: (hit) => events.emit("phaseHit", hit) });
  holders.listen(stage.marks, "onChange");
  const actors = createActors({ host, stage, events, assets, players, figures, nightLook, camera });
  const look: ViewState = { focusDistance: 9, blur: 0, exposure: 1, light: 1, letterbox: 0, sway: NEUTRAL.sway }, travel = createTravel({ host, stage, actors, camera, view, events, ready: () => true, look });
  const pipeline = createPipeline({ renderer, scene, camera, quality: QUALITY.hoch });
  const shafts = createLightShafts(stage, pipeline), contact = createContactLight(stage, pipeline), floorMirror = createFloorMirror(stage, pipeline, actors.lagging), highlight = createHighlight({ renderer, camera, pipeline });
  const ctx: WorldContext = { host, stage, held: createHeldPlaces(), scene, camera, renderer, pipeline, settings, events, view: look, actor: actors.view, floors: floorMirror, baked };
  const goal = () => lifted(goalAt(stage.active.frame, stage.active.world, [runtime.state.player.x, runtime.state.player.y]), camera.aspect);
  let shown = first, time = 0;
  stage.setActive(first); stage.show([first]); stage.sync(runtime.state, { snap: true });
  actors.reset(first, { player: true }); actors.refresh(); view.snap(goal()); view.update(0);
  runtime.events.on("roomEntered", ({ room }) => { const from = shown; shown = room; travel.start(from, room); });
  const features = startFeatures(ctx), exit = createRoomExit(stage, renderer, { features, actors, floorMirror, store });
  if (!keep) exit.keeper.keep = () => 0;
  const draw = () => { nextFrame(renderer); pipeline.render(); }, previews = createPreviews({ renderer, stage, refresh: actors.refresh, draw() { features.update({ dt: 0, time }); floorMirror(); draw(); } });
  const pass = warmPass(renderer, () => pipeline.scenePass);

  /** Ein Bild wie in der Schleife des Spiels */
  const frame = (dt = STEP) => {
    previews.run();
    host.frame(dt * 1000);
    time += dt;
    travel.update(dt); actors.update(dt); stage.update(dt, time);
    if (!travel.active) view.follow(goal());
    view.update(dt); travel.applyCamera();
    features.update({ dt, time });
    camera.updateMatrixWorld();
    for (const follow of [shafts, contact]) follow(dt + travel.skipped);
    floorMirror(); highlight.update(dt);
    draw();
  };
  const run = async (count: number) => { for (let i = 0; i < count; i++) { frame(); await nextTick(); } };
  const warmup = createWarmup({ stage, first, ...pass, warmed: features.warmed, reveal: previews.reveal });
  await (await warmup).finish(nextTick);
  window.dispatchEvent(new Event("pointerdown")); // ab hier darf es klingen
  await run(20);

  /** Der Raum kommt neben den, der steht, samt Dateien, Figuren und allen Paketen, und ist danach warm. */
  const enter = async (id: string) => {
    const fresh = await wantRoom(id), light = (await loadLights(lightOf(id))).get(id);
    if (light) baked.set(id, light);
    stage.add(id, fresh); actors.enter(id, fresh); features.enter(id);
    baked.delete(id);
    stage.sync(runtime.state, { snap: true, room: id });
    countInstances(meshesIn(stage.room(id).group));
    await only(scene, meshesIn(scene), pass.compile);
    only(scene, meshesIn(scene), pass.draw);
    for (const work of features.warmed(id)) while (work.next());
    const seen = previews.reveal(id);
    frame();
    await seen;
  };
  /** Die Spielfigur geht hinüber: durch die Tür, sonst wie `passages` es sagt, sonst als Schnitt. */
  const go = async (to: string) => {
    const from = shown;
    if (!doorBetween(worlds, from, to)) worlds.get(from)!.passages[to] ??= { how: "schnitt" };
    runtime.runEffects([{ type: "changeRoom", room: to, spawn: Object.keys(content.rooms.get(to)!.def.spawns)[0]! }]);
    for (let i = 0; travel.active || shown !== to; i++) {
      if (i > LONGEST) throw new Error(`Der Wechsel von „${from}“ nach „${to}“ endet nicht`);
      if (shown === from) runtime.dispatch({ type: "skip" }); // Ein Gespräch oder eine Szene läuft noch, erst danach wechselt der Kern.
      frame();
      await nextTick();
    }
    // Ein Ziel hervorheben und wieder loslassen, wie es der Zeiger tut
    highlight.set({ meshes: visibleMeshes(stage.active.group).slice(0, 1), clip: stage.active.targets[0] as Mesh });
    await run(5);
    highlight.set(undefined);
    await run(40);
  };
  return {
    gpu, held: holders.held, stage, scene, store, events, warmup, enter, go, run, leave: exit.leave,
    dispose() { features.dispose(); actors.dispose(); highlight.dispose(); pipeline.dispose(); renderer.dispose(); holders.stop(); },
  };
}
