// Regie je Raum: Ausblenden, gemalter Schatten und Szenen kommen mit dem Raum, gehen mit ihm und kommen neu wieder.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test, type TestContext } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { Group, PerspectiveCamera, Scene, Vector3, type Mesh, type Object3D } from "three/webgpu";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../../tools/lib/games.mjs";
import { createRuntimeHost } from "../../app/runtimeHost.ts";
import { createActors } from "../../world/actors.ts";
import type { LoadedAsset } from "../../world/assets.ts";
import type { RoomPart, SceneEvents, WorldContext } from "../../world/context.ts";
import { FIGURES } from "../../world/figures.ts";
import { createHeldPlaces } from "../../world/held.ts";
import { loadGame } from "../../world/loadGame.ts";
import type { NightLook } from "../../world/nightLook.ts";
import { noCanvas } from "../../world/noCanvas.ts";
import { runFeatures } from "../../world/runFeatures.ts";
import type { Room3D } from "../../world/schema.ts";
import { createStage, type StageRoom } from "../../world/stage.ts";
import { assetsOf } from "../../world/testAssets.ts";
import { content as demo, worlds as demoWorlds } from "../../world/testWorld.ts";
import { enterAll, enteringAll } from "./roomHolders.ts";
import { inRoom, type SceneCamera } from "./scene.ts";

// Stile kann Node nicht lesen.
registerHooks({ resolve: (name, context, next) => name.endsWith(".css") ? { url: "data:text/javascript,", shortCircuit: true } : next(name === "@game" ? new URL("../../world/noExtras.ts", import.meta.url).href : name, context) });
const { default: extras } = await import("@game"), { default: director } = await import("./index.ts");
const { createForecourt, forecourt } = await import("../../hauptspiel/forecourt/index.ts"), { createComes, placeOf } = await import("../../hauptspiel/farewell/comes.ts"), { createDoorLight } = await import("../../hauptspiel/farewell/doorLight.ts"), { default: specs } = await import("../../hauptspiel/blocks.ts");
const LOOK = { rim: 1, crease: 1 }, NIGHT = { stages: { fremd: LOOK, angesprochen: LOOK, bekannt: LOOK }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook;

type Game = { content: ContentIndex; worlds: ReadonlyMap<string, Room3D>; first: string; assets?: (room: string) => Map<string, LoadedAsset>; scenes?: NonNullable<typeof extras.scenes>; blocks?: NonNullable<typeof extras.blocks> };
function setup(t: TestContext, { content, worlds, first, assets = () => new Map(), scenes = [], blocks }: Game) {
  noCanvas(t);
  const errors = t.mock.method(console, "error", () => {}).mock, { window, location, matchMedia } = globalThis;
  Object.assign(globalThis, { window: new EventTarget(), location: { search: "?title=0" }, matchMedia: () => ({ matches: false }) });
  Object.assign(document, { documentElement: { toggleAttribute() {} } });
  extras.scenes = scenes;
  if (blocks) extras.blocks = blocks;
  const spawn = Object.keys(content.rooms.get(first)!.def.spawns)[0]!, host = createRuntimeHost(createRuntime(content, { room: first, spawn })), scene = new Scene(), camera = new PerspectiveCamera(), events = createEventBus<SceneEvents>();
  const stage = createStage({ scene, content, worlds, assets: assets(first), rooms: [first], onHit() {} }), actors = createActors({ host, stage, events, assets: new Map(), players: [content.game!.player], figures: new Map(), nightLook: NIGHT, camera });
  const controls = { aoStrength: { value: 0 }, vignette: { value: 0 } }, view = { sway: { roll: 0, drift: 0, zoom: 0, sec: 4 } };
  const ctx = { host, stage, scene, camera, events, view, actor: actors.view, held: createHeldPlaces(), pipeline: { controls }, renderer: { domElement: new EventTarget() }, settings: { values: { compare: 0 } } } as unknown as WorldContext;
  const all = runFeatures(ctx, { director }), tick = () => { actors.update(0.1); all.update({ dt: 0.1, time: 1 }); };
  t.after(() => { all.dispose(); Object.assign(globalThis, { window, location, matchMedia }); delete extras.scenes; delete extras.blocks; });
  stage.show([first]); actors.refresh(); tick();
  return {
    ctx, stage, tick, scene, runtime: host.runtime, actor: actors.view, refresh: actors.refresh,
    come(room: string) { stage.add(room, assets(room)); actors.enter(room, new Map()); all.enter(room); all.warmed(room); },
    go(room: string) { all.leave(room); actors.leave(room); stage.remove(room); tick(); },
    visit(room: string) { stage.setActive(room); stage.show([room]); tick(); tick(); },
    problems: () => errors.calls.map((c) => String(c.arguments[0])).filter((m) => m.startsWith("feature.")), forget: () => errors.resetCalls(),
  };
}
async function gone(seen: WeakRef<Object3D>): Promise<boolean> {
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void;
  for (let i = 0; i < 8 && seen.deref(); i++) { await new Promise((next) => setTimeout(next, 10)); collect(); }
  return !seen.deref();
}
const named = (room: StageRoom, name: string) => { let n = 0; room.group.traverse((o) => { n += Number(o.name === name); }); return n; };

test("FA-E-37: Regie je Raum: Ausblenden und gemalter Schatten sind nach jedem Kommen da und halten den Raum nicht fest", async (t) => {
  // Alles aus dem Raum ist markiert, also blendet es aus.
  const marked = (room: string) => { const all = assetsOf(room); for (const { root } of all.values()) root.traverse((o) => { if ((o as Mesh).isMesh && !("isInstancedMesh" in o)) o.userData.fade = true; }); return all; };
  const { stage, come, go, visit, problems, forget } = setup(t, { content: demo, worlds: demoWorlds, first: "foyer", assets: marked });
  const faded = (room: StageRoom) => { let n = 0; room.group.traverse((o) => { n += Number(o.userData.shown !== undefined); }); return n; };
  const counts: number[][] = [];
  for (let i = 0; i < 2; i++) { come("galerie"); visit("galerie"); counts.push([named(stage.room("galerie"), "gemalter-schatten"), faded(stage.room("galerie"))]); visit("foyer"); if (i === 0) go("galerie"); }
  assert.equal(counts[0]![0], 1);
  assert.ok(counts[0]![1]! > 0);
  assert.deepEqual(counts[1], counts[0]);
  const seen = new WeakRef<Object3D>(stage.room("galerie").group);
  go("galerie");
  assert.deepEqual(problems(), []);
  forget();
  assert.ok(await gone(seen), "Die Regie hält den Raum fest");
});

test("FA-E-40: Regie je Raum: Vorplatz und Zimmer bekommen Kulisse, Box und Türlicht bei jedem Kommen, danach hält sie niemand fest", async (t) => {
  const { content, worlds } = loadGame(GAMES.hauptspiel!);
  for (const id of content.characters.keys()) FIGURES[id] ??= FIGURES.vita!;
  const { stage, scene, come, go, visit, problems, forget } = setup(t, { content, worlds, first: "korridor", scenes: [createForecourt, createComes], blocks: { specs, create: { tuerlicht: createDoorLight } } });
  const before = scene.onBeforeRender, parts = (room: string) => stage.room(room).group.children.length, seen: WeakRef<Object3D>[] = [];
  for (const room of ["vorplatz", "zimmer"]) {
    const built: number[] = [];
    for (let i = 0; i < 2; i++) {
      come(room); visit(room); built.push(parts(room)); seen.push(new WeakRef<Object3D>(stage.room(room).group));
      visit("korridor"); go(room);
      assert.equal(scene.onBeforeRender, before, "Das Licht des Abends endet mit dem Platz");
    }
    assert.equal(built[1], built[0], room);
    assert.ok(built[0]! > worlds.get(room)!.assets.length, "Die Szene hat etwas in den Raum gestellt");
  }
  assert.deepEqual(problems(), []);
  forget();
  for (const room of seen) assert.ok(await gone(room), "Eine Szene hält ihren Raum fest");
});

/** So viele Schritte braucht jeder Teil der Kulisse mindestens, rund zwei Drittel des heutigen Stands. */
const PARTS = { Wolken: 20, Bodenhöhe: 20, Spuren: 3, Krume: 15, Streiflicht: 8, Lage: 24, Weg: 20, Fels: 8, Risse: 50, Mauerwerk: 9, Netze: 6, Incendium: 4, Akademie: 10, Steine: 16, Ferne: 6, Stücke: 6 };
test("FA-E-40: Regie je Raum: Die Kulisse des Vorplatzes rechnet in vielen kleinen Schritten, und wer mittendrin abbricht, hinterlässt nichts", (t) => {
  const { content, worlds } = loadGame(GAMES.hauptspiel!);
  for (const id of content.characters.keys()) FIGURES[id] ??= FIGURES.vita!;
  const { ctx, stage, scene } = setup(t, { content, worlds, first: "korridor" });
  stage.add("vorplatz", new Map());
  const room = stage.room("vorplatz"), scenery = createForecourt(ctx), now = () => [room.group.children.length, scene.onBeforeRender, scene.background, forecourt()], before = now();
  const broken = enteringAll(room, [scenery]);
  for (let i = 0; i < 100; i++) assert.equal(broken.next().done, false);
  assert.deepEqual(now(), before, "Vor dem letzten Schritt steht noch nichts in der Bühne");
  broken.return(undefined as never);
  assert.deepEqual(now(), before);
  const steps = enteringAll(room, [scenery]), counts: Record<string, number> = {};
  let step = steps.next();
  for (; !step.done; step = steps.next()) {
    counts[step.value] = (counts[step.value] ?? 0) + 1;
    if (step.value !== "Regie") assert.deepEqual(now(), before, `Bei „${step.value}“ ${counts[step.value]} steht schon etwas in der Bühne`);
  }
  assert.ok(forecourt() && room.group.children.length > (before[0] as number));
  // Am Stück stand das Hauptmenü dafür 1,7 s. Gezählt statt gemessen, damit die Last des Rechners nichts ändert, und je Teil, damit keiner wieder am Stück rechnet.
  assert.deepEqual(Object.entries(PARTS).filter(([name, least]) => (counts[name] ?? 0) < least).map(([name, least]) => `${name}: ${counts[name] ?? 0} statt mindestens ${least} Schritte`), []);
  step.value.dispose();
  assert.deepEqual(now(), [before[0], before[1], scene.background, undefined]);
});

test("FA-E-40: Regie je Raum: Kommt der Vorplatz nach dem Abschied wieder, ist die Box schon verstaut und Gutta schon da", (t) => {
  const { content, worlds } = loadGame(GAMES.hauptspiel!), BOX = "box-der-mutter", VORPLATZ = "vorplatz";
  for (const id of content.characters.keys()) FIGURES[id] ??= FIGURES.vita!;
  const { stage, runtime, actor, refresh, come, visit, problems } = setup(t, { content, worlds, first: "korridor", scenes: [createComes] });
  runtime.setFlag("vorplatz.box"); runtime.setFlag("vorplatz.verabschiedet"); runtime.runEffects([{ type: "addItem", item: BOX }]);
  come(VORPLATZ);
  const box = stage.room(VORPLATZ).given.get("box")!, gutta = actor("figur-cognitio-gutta-professor", VORPLATZ)!.root, [endX, endZ] = placeOf(0);
  stage.show([VORPLATZ]); refresh(); // wie die Türfahrt
  visit(VORPLATZ);
  assert.equal(box.visible, false);
  assert.ok(gutta.visible && Math.hypot(gutta.position.x - endX, gutta.position.z - endZ) < 0.01, `Gutta steht bei ${gutta.position.toArray().join()}`);
  assert.deepEqual(problems(), []);
});

test("FA-E-39: Regie je Raum: Scheitert ein Teil, lassen alle den Raum los, und beim Gehen räumen trotz Fehler alle auf", () => {
  const log: string[] = [], room = { id: "a" } as StageRoom, part = (name: string, fails = false) => ({ room: () => { log.push(`+${name}`); return { dispose() { log.push(`-${name}`); if (fails) throw new Error(name); } }; } });
  assert.throws(() => enterAll(room, [part("eins"), part("zwei"), { room() { throw new Error("drei"); } }]), /drei/);
  assert.deepEqual(log.splice(0), ["+eins", "+zwei", "-zwei", "-eins"]);
  const all = enterAll(room, [part("eins"), {}, part("zwei", true)]);
  assert.throws(() => all.dispose(), /zwei/);
  assert.deepEqual(log, ["+eins", "+zwei", "-zwei", "-eins"]);
});

test("FA-E-39: Regie je Raum: Eine Szene mit `inRoom` läuft nur, solange ihr Raum steht", () => {
  const log: string[] = [], groups: Group[] = [], scene = inRoom("a", (room): SceneCamera => { groups.push(room.group); return { update() { log.push("bild"); }, reset() { log.push("reset"); }, dispose() { log.push("weg"); } }; });
  const roomOf = (id: string) => ({ id, group: new Group(), at: new Vector3() }) as unknown as StageRoom;
  scene.update(1); scene.reset();
  assert.equal(scene.room!(roomOf("b")), undefined);
  for (let i = 0; i < 2; i++) { const part = scene.room!(roomOf("a")) as RoomPart; scene.update(1); scene.reset(); part.dispose(); scene.update(1); }
  scene.dispose();
  assert.deepEqual(log, ["bild", "reset", "weg", "bild", "reset", "weg"]);
  assert.notEqual(groups[0], groups[1]);
});
