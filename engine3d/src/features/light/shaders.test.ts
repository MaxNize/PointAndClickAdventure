// Jeder Raum jedes Spiels samt seinen gebauten Modellen: Lässt sich ein Shader nicht bauen, werfen `compile` und `draw` der
// nachgebauten Grafikkarte. Im Browser zeichnet three dann still mit einem leeren Material weiter.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test, type TestContext } from "node:test";
import type { Mesh, Object3D, PassNode } from "three/webgpu";
import { pass } from "three/tsl";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { ROOT } from "../../../tools/lib/alias.mjs";
import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import { GAMES } from "../../../tools/lib/games.mjs";
import { assetsOf } from "../../app/roomWork.ts";
import { isKept } from "../../materials/kept.ts";
import { loadGlb, type LoadedAsset } from "../../world/assets.ts";
import type { SceneEvents, WorldContext } from "../../world/context.ts";
import { createHeldPlaces } from "../../world/held.ts";
import { loadGame } from "../../world/loadGame.ts";
import { noCanvas } from "../../world/noCanvas.ts";
import { rings } from "../../world/residency.ts";
import { runFeatures } from "../../world/runFeatures.ts";
import { createStage } from "../../world/stage.ts";
import light from "./index.ts";
import { lightRooms, setLitRooms } from "./rooms.ts";
import { lightOf } from "./testLight.ts";

const fileOf = (id: string) => `${ROOT}assets-out/${id}.glb`;
/** Was keine Quelle hat, bleibt ein Graukasten. Fehlt ein gebautes Modell, prüfte dieser Test nichts. */
function isBuilt(id: string): boolean {
  const built = fs.existsSync(fileOf(id));
  assert.ok(built || !fs.existsSync(`${ROOT}assets-src/${id}`), `${id}.glb fehlt. Erst „npm run assets“`);
  return built;
}
/** Wie `asset-store` im Spiel: Alle Räume bekommen dasselbe geladene Modell. */
function modelStore(only: (id: string) => boolean) {
  const loaded = new Map<string, Promise<LoadedAsset>>();
  const load = (id: string) => loaded.get(id) ?? loaded.set(id, loadGlb(id, { get: async () => new Uint8Array(await fs.promises.readFile(fileOf(id))).buffer })).get(id)!;
  return async (ids: string[]) => new Map(await Promise.all(ids.filter((id) => only(id) && isBuilt(id)).map(async (id) => [id, await load(id)] as const)));
}

type Loaded = ReturnType<typeof loadGame>;
/** In einer Schicht nur ihre eigenen Räume, die des Grundspiels kommen mit ihm dran */
const ownRooms = (game: Loaded): Loaded => { const mine = <T,>(of: Map<string, T>) => new Map([...of].filter(([id]) => game.own.has(id))); return { ...game, worlds: mine(game.worlds), rooms: mine(game.rooms) }; };
/** Startet in einem Raum und holt die anderen in der Reihenfolge des Spiels nach. `seen` sieht jeden Raum, sobald er steht. */
async function visit(t: TestContext, { content, worlds, rooms }: Loaded, start: string, only: (id: string) => boolean, seen: (stage: ReturnType<typeof createStage>, room: string) => void = () => {}) {
  noCanvas(t);
  t.mock.method(console, "warn", () => {});
  setLitRooms(lightRooms(rooms));
  const lit = new Set(lightRooms(rooms).map((r) => r.room)), models = modelStore(only), wanted = (id: string) => models(assetsOf(id, { content, worlds })), baked = new Map(lit.has(start) ? [[start, lightOf(start)]] : []);
  const gpu = await createFakeGpu(), { scene, renderer, camera } = gpu, stage = createStage({ scene, content, worlds, assets: await wanted(start), rooms: [start], bakedRoom: (id) => lit.has(id), onHit() {} });
  const ctx = { stage, held: createHeldPlaces(), scene, renderer, baked, pipeline: { scenePass: pass(scene, camera) as unknown as PassNode, followLight() {} }, events: createEventBus<SceneEvents>() } as unknown as WorldContext;
  const all = runFeatures(ctx, { light }), known = new Map([...worlds].map(([id, world]) => [id, { def: content.rooms.get(id)!.def, world }]));
  t.after(() => { all.dispose(); });
  const build = async (room: string) => {
    seen(stage, room);
    scene.traverse((o) => { o.frustumCulled = false; });
    await gpu.compile();
    for (let i = 0; i < 2; i++) { all.update({ dt: 0.1, time: 0 }); gpu.draw(); }
  };
  await build(start);
  for (const room of rings(known, start).flat()) {
    if (lit.has(room)) baked.set(room, lightOf(room));
    stage.add(room, await wanted(room)); all.enter(room); stage.show([...stage.rooms.keys()], { all: true });
    await build(room);
  }
  assert.equal(stage.rooms.size, worlds.size);
}

for (const [name, dirs] of Object.entries(GAMES)) {
  const game = ownRooms(loadGame(dirs)), handed = new Set([...game.worlds.values()].flatMap((w) => Object.values(w.gives).map((g) => g.asset))), [first] = game.worlds.keys();
  test(`FA-E-34: Jeder Shader jedes Raums lässt sich mit den gebauten Modellen bauen, ${name}`, async (t) => { await visit(t, game, first!, () => true); });
  if (handed.size) for (const start of game.worlds.keys()) test(`FA-E-34: Übergaben tragen weder Licht noch Material eines anderen Raums mit, ${name} ab „${start}“`, async (t) => {
    let meshes = 0;
    await visit(t, game, start, (id) => handed.has(id), (stage, room) => stage.room(room).given.forEach((item, give) => item.traverse((o: Object3D) => {
      if (!(o as Mesh).isMesh) return;
      meshes++;
      assert.ok(isKept((o as Mesh).material as never), `${room}, ${give}: „${o.name}“ trägt eine Kopie statt des Materials seines Platzes`);
      const { baked, probe } = o.userData as { baked?: object; probe?: { low: { isVector4?: true } } };
      assert.ok(baked === undefined && (probe?.low.isVector4 ?? true), `${room}, ${give}: „${o.name}“ trägt fremdes Licht`);
    })));
    assert.ok(meshes > 0);
  });
}
