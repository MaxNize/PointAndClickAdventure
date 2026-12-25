// Prüfseite für tools/check/steps/raumplaetze.mjs: Echte Räume mit ihren GLB und ihrem gebackenen Licht kommen auf die Bühne,
// gehen und kommen wieder. Gezählt wird auf der echten Grafikkarte: neue Programme beim Wiederkommen, und was liegen bleibt.
// Die Pakete des Spiels (Effekte, Klang, Figuren) sind nicht dabei, sie halten bisher alle Räume fest.
import { PerspectiveCamera, Scene, type Mesh, type Object3D } from "three/webgpu";
import built, { lights } from "virtual:built-assets";
import { loadGameContent } from "../src/app/content.ts";
import { createSlotRig } from "../src/features/light/rig.ts";
import { attachBaked } from "../src/render/baked/attach.ts";
import { releaseLight } from "../src/render/baked/lightFile.ts";
import { loadLights } from "../src/render/baked/loadLights.ts";
import { createMixer, type Mixer } from "../src/render/baked/mixer.ts";
import { seatLight } from "../src/render/baked/seatLight.ts";
import { dropRenderLists } from "../src/render/dropLists.ts";
import { createPipeline } from "../src/render/pipeline.ts";
import { QUALITY } from "../src/render/quality.ts";
import { createRenderer, setOutputSize } from "../src/render/renderer.ts";
import { settleShaders } from "../src/render/sameShaders.ts";
import { createAssetStore } from "../src/world/assetStore.ts";
import { createRoomExit } from "../src/world/roomExit.ts";
import { createStage } from "../src/world/stage.ts";
import { createViewCamera, goalAt } from "../src/world/viewCamera.ts";
import { only } from "../src/world/warmup.ts";
import { warmPass } from "../src/world/warmPass.ts";
import { nextFrame } from "./frames.ts";
import { watchGpu, type Live, type Made } from "./liveGpu.ts";

const FIRST = "foyer", ROOM = "werkstatt", NEXT = "galerie", SEAT = "lampen";
/** Ein Raum kam und ging. `made`: was sein Kommen gebaut hat, `live` und `glb`: was danach noch da ist, `gone`: aus dem Hauptspeicher verschwunden */
export type Round = { room: string; made: Made; full: Live; live: Live; glb: number; gone: boolean };

const drawnIn = (root: Object3D): Mesh[] => { const out: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined) out.push(o as Mesh); }); return out; };
const collect = (globalThis as { gc?: () => void }).gc;
async function isGone(ref: WeakRef<object>): Promise<boolean> {
  if (!collect) throw new Error("Der Browser braucht --js-flags=--expose-gc");
  for (let i = 0; i < 20 && ref.deref(); i++) { await new Promise((next) => setTimeout(next, 50)); collect(); }
  return !ref.deref();
}

async function setup(forceWebGL: boolean) {
  const { renderer } = await createRenderer({ canvas: document.createElement("canvas"), forceWebGL }), gpu = watchGpu(renderer), { content, worlds, lit } = loadGameContent();
  setOutputSize(renderer, 640, 360);
  settleShaders(renderer);
  const scene = new Scene(), camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), view = createViewCamera(camera), store = createAssetStore(built), never = new AbortController().signal, mixers = new Map<string, Mixer>();
  const fetchRoom = (id: string) => store.want(id, [`${id}-huelle`, ...worlds.get(id)!.assets.map((a) => a.id)], never);
  const stage = createStage({ scene, content, worlds, assets: await fetchRoom(FIRST), rooms: [FIRST], bakedRoom: () => true, onHit() {} });
  const pipeline = createPipeline({ renderer, scene, camera, quality: QUALITY.hoch }), { compile, draw } = warmPass(renderer, () => pipeline.scenePass);

  /** Licht wie im Spiel: feste Lampen und gebackenes Licht des Platzes. Der zweite Raum auf dem Platz findet beides vor. */
  const light = async (id: string) => {
    const seat = stage.seat(id), room = stage.room(id), { file, stale } = (await loadLights({ [id]: lights[id]! })).get(id)!;
    if (!seat.parts.has(SEAT)) {
      const rig = createSlotRig(lit.find((l) => l.room === id)!);
      seat.setLights(rig.room);
      seat.root.add(rig.lenders!);
      seat.parts.set(SEAT, { dispose() {} });
    }
    const target = seatLight(seat);
    target.sit(file);
    room.group.updateWorldMatrix(true, false);
    const mixer = createMixer(renderer, file, target, room.group.matrixWorld);
    attachBaked(room, file, target.light, stale);
    mixer.update();
    releaseLight(file);
    mixers.set(id, mixer);
  };
  const frame = () => { nextFrame(renderer); pipeline.render(); };
  /** Übersetzt und zeichnet alles im Raum wie das Aufwärmen, dann zwei ganze Bilder */
  const show = async (id: string) => {
    const { frame: at, world, def } = stage.plan(id), { x, y } = Object.values(def.spawns)[0]!;
    stage.show([FIRST, id], { all: true });
    view.snap(goalAt(at, world, [x, y])); view.update(0);
    await only(scene, drawnIn(scene), compile);
    only(scene, drawnIn(scene), draw);
    frame(); frame();
  };
  const settled = () => new Promise((next) => setTimeout(next, 300));
  await light(FIRST);
  await show(FIRST);
  await settled();
  return { renderer, gpu, stage, store, fetchRoom, light, show, frame, mixers, pipeline, settled };
}

/** `faulty`: Gegenprobe, ohne Halter und mit einem vergessenen Mischer */
export async function checkRoomSeats(forceWebGL: boolean, faulty = false): Promise<Round[]> {
  const { renderer, gpu, stage, store, fetchRoom, light, show, frame, mixers, pipeline, settled } = await setup(forceWebGL), exit = faulty ? undefined : createRoomExit(stage, renderer), rounds: Round[] = [];
  const leave = (id: string) => {
    stage.show([FIRST]);
    if (!exit) { stage.remove(id); dropRenderLists(renderer); } else { mixers.get(id)!.dispose(); exit.leave(id); }
    mixers.delete(id);
    store.release(id);
    frame(); frame();
  };
  const visit = async (room: string): Promise<Round> => {
    const assets = await fetchRoom(room), made = await gpu.count(async () => { stage.add(room, assets); await light(room); await show(room); await settled(); });
    const full = { ...gpu.live }, group = new WeakRef(stage.room(room).group);
    assets.clear();
    leave(room);
    await settled();
    return { room, made, full, live: { ...gpu.live }, glb: store.count, gone: await isGone(group) };
  };
  for (const room of faulty ? [ROOM, ROOM] : [ROOM, ROOM, NEXT, ROOM, NEXT]) rounds.push(await visit(room));
  pipeline.dispose(); renderer.dispose();
  return rounds;
}
