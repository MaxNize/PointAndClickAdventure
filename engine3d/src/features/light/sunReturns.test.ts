// Der Raum mit der sinkenden Sonne geht und kommt wieder, auch mitten im Gleiten: Der Stand gilt sofort, nichts bleibt hängen.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { MathUtils, Vector3, type DirectionalLight, type Object3D, type PassNode } from "three/webgpu";
import { pass } from "three/tsl";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { ROOT } from "../../../tools/lib/alias.mjs";
import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import { gameDirs } from "../../../tools/lib/games.mjs";
import { LIGHT_WIDTH, PROBE_WIDTH, type LightFile } from "../../render/baked/lightFile.ts";
import type { LoadedLight } from "../../render/baked/loadLights.ts";
import type { SceneEvents, WorldContext } from "../../world/context.ts";
import { createHeldPlaces } from "../../world/held.ts";
import { loadGame } from "../../world/loadGame.ts";
import { noCanvas } from "../../world/noCanvas.ts";
import { createRoomExit } from "../../world/roomExit.ts";
import { runFeatures } from "../../world/runFeatures.ts";
import { createStage } from "../../world/stage.ts";
import { asset } from "../../world/testAssets.ts";
import light from "./index.ts";
import { lightRooms, litRooms, setLitRooms } from "./rooms.ts";
import { wayOf } from "./stands.ts";
import type { RoomLight } from "./values.ts";

const FIRST = "korridor", ID = "pruefungssaal";
const K = "pruefung.kupfer.getrennt", Z = "pruefung.zinn.getrennt", G = "pruefung.kupfer.geklebt", B = "pruefung.bestanden";
const STEPS = [[], [K], [K, Z], [K, Z, G], [K, Z, G, B]], SUNS = ["sonne", "sonne-2", "sonne-3", "sonne-4", "sonne"];

const words = (n: number) => ({ color: new Uint32Array(n), direction: new Uint32Array(n) });
const lightOf = (room: string, layers: string[]): LoadedLight => ({ stale: [], file: { room, layers, base: 1, count: 1, height: 1, map: { size: 0, small: 0, corners: 0 }, probes: { min: [0, 0, 0], count: [2, 2, 2], spacing: 1 }, doors: [], entries: [], data: words(LIGHT_WIDTH * layers.length), mapData: words(0), smallData: words(0), uv: new Float32Array(2), probeData: layers.map(() => new Float32Array(8 * PROBE_WIDTH)), words32: new Uint32Array(1) } as unknown as LightFile });

async function setup(t: TestContext) {
  noCanvas(t);
  t.mock.method(console, "warn", () => {});
  const errors = t.mock.method(console, "error", () => {}).mock, gpu = await createFakeGpu(), { scene, renderer, camera } = gpu;
  const { content, worlds, rooms } = loadGame(gameDirs(ROOT).find((g) => g.id === "hauptspiel")!), before = litRooms();
  setLitRooms(lightRooms(rooms)); t.after(() => setLitRooms(before));
  const values = litRooms().find((r) => r.room === ID) as RoomLight, layers = ["ruhe", ...new Set(values.lights.flatMap((l) => l.layer ?? []))];
  const assetsOf = (room: string) => new Map([`${room}-huelle`, ...worlds.get(room)!.assets.map((a) => a.id)].map((id) => [id, asset("holz-dunkel")] as const));
  const stage = createStage({ scene, content, worlds, assets: assetsOf(FIRST), rooms: [FIRST], bakedRoom: () => true, onHit() {} }), baked = new Map([[FIRST, lightOf(FIRST, ["ruhe"])]]);
  stage.show([FIRST]);
  const ctx = { stage, scene, renderer, baked, pipeline: { scenePass: pass(scene, camera) as unknown as PassNode, followLight() {} }, events: createEventBus<SceneEvents>(), held: createHeldPlaces() } as unknown as WorldContext;
  const all = runFeatures(ctx, { light }), exit = createRoomExit(stage, renderer, { features: all });
  const state = createRuntime(content, { room: ID, spawn: Object.keys(content.rooms.get(ID)!.def.spawns)[0]! }).state, at = (step: number) => ({ ...state, flags: new Set(["pruefung.begonnen", ...STEPS[step]!]) });
  const tick = (sec = 0) => { for (let left = sec; left >= 0; left -= 1 / 30) { stage.room(ID).drives.update(1 / 30); all.update({ dt: 1 / 30, time: 0 }); } };
  const come = (step: number) => { baked.set(ID, lightOf(ID, layers)); stage.add(ID, assetsOf(ID)); stage.sync(at(step), { snap: true, room: ID }); all.enter(ID); stage.show([FIRST, ID], { all: true }); all.update({ dt: 1 / 60, time: 0 }); };
  const go = () => { stage.show([FIRST]); exit.leave(ID); baked.delete(ID); all.update({ dt: 1 / 60, time: 0 }); };
  const suns = () => { const found: DirectionalLight[] = []; stage.seat(ID).root.traverse((o: Object3D) => { if (o.name === "sonne") found.push(o as DirectionalLight); }); return found; };
  const problems = () => errors.calls.map((c) => String(c.arguments[0])).filter((m) => /feature\.|light\./.test(m));
  return { values, stage, come, go, tick, at, suns, problems };
}
const heightOf = (l: DirectionalLight) => MathUtils.radToDeg(wayOf(l.position.toArray(), l.target.position.toArray()).up);

test("FA-E-34: Kommt der Prüfungssaal wieder, steht die Sonne sofort im Stand des Spielstands, für Licht und Schatten", async (t) => {
  const { values, come, go, suns, problems } = await setup(t);
  // Auch rückwärts: Ein geladener älterer Spielstand oder ein neues Spiel beginnt wieder oben.
  for (const step of [3, 0, 2, 4, 1, 3, 4, 0]) {
    come(step);
    const spec = values.lights.find((l) => l.name === SUNS[step])!, wanted = new Vector3(...spec.target!).sub(new Vector3(...spec.position)).normalize(), all = suns();
    assert.ok(all.length >= 2, "Platz und Schattenkamera");
    for (const l of all) assert.ok(l.target.position.clone().sub(l.position).normalize().distanceTo(wanted) < 1e-5, `Stand ${step + 1}: ${heightOf(l).toFixed(1)}° hoch`);
    // Der Platz steht weit weg, die Schattenkamera nah.
    const seat = all.reduce((a, b) => (a.position.length() > b.position.length() ? a : b)), shines = values.lights.find((l) => l.name === (step === 4 ? "daemmerschein" : SUNS[step]))!;
    assert.ok(Math.abs(seat.intensity - shines.intensity) < 1e-6, `Stand ${step + 1} leuchtet mit ${seat.intensity} statt ${shines.intensity}`);
    go();
  }
  assert.deepEqual(problems(), []);
});

test("FA-E-34: Geht der Saal mitten im Gleiten, hängt nichts nach: Die Sonne steht danach still im neuen Stand", async (t) => {
  const { values, stage, come, go, tick, at, suns, problems } = await setup(t);
  come(2);
  const high = heightOf(suns()[0]!);
  stage.sync(at(3));
  tick(3);
  const half = heightOf(suns()[0]!), low = MathUtils.radToDeg(wayOf(values.lights.find((l) => l.name === "sonne-4")!.position, values.lights.find((l) => l.name === "sonne-4")!.target).up);
  assert.ok(half < high - 0.5 && half > low + 0.5, `gleitet: ${high.toFixed(1)}° → ${half.toFixed(1)}° → ${low.toFixed(1)}°`);
  go();
  come(3);
  const places = () => suns().map((l) => [...l.position.toArray(), ...l.target.position.toArray(), l.intensity]), first = places();
  for (const l of suns()) assert.ok(Math.abs(heightOf(l) - low) < 1e-3);
  tick(2);
  assert.deepEqual(places(), first);
  assert.deepEqual(problems(), []);
});
