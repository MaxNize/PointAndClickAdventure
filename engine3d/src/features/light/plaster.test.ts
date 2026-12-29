// Ton des Putzes je Farbwelt (`putz` in farbwelten.json): wer ihn bekommt, wann er wechselt und dass er mit dem Raum wieder geht.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import type { PassNode } from "three/webgpu";
import { pass } from "three/tsl";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import { GAMES } from "../../../tools/lib/games.mjs";
import { prepareLight } from "../../app/roomLight.ts";
import type { SceneEvents, WorldContext } from "../../world/context.ts";
import { createHeldPlaces } from "../../world/held.ts";
import { loadGame } from "../../world/loadGame.ts";
import { noCanvas } from "../../world/noCanvas.ts";
import { composePalettes, linearOf, PALETTE_FILE } from "../../world/palettes.ts";
import { runFeatures } from "../../world/runFeatures.ts";
import { createStage } from "../../world/stage.ts";
import { assetsOf } from "../../world/testAssets.ts";
import { content, worlds } from "../../world/testWorld.ts";
import light from "./index.ts";
import { createPaletteSwitch, hasPalette, withPalette } from "./palette.ts";
import { lightRooms, setLitRooms } from "./rooms.ts";
import { lightOf } from "./testLight.ts";
import { ROOMS } from "./testRooms.ts";

const FIRST = "foyer", NEXT = "werkstatt", PLAIN = [1, 1, 1];
const PALE = { sonne: ["#ffffff", 1], himmel: ["#ffffff", 1], nacht: ["#ffffff", 1], schatten: ["#ffffff", 1], dunst: ["#ffffff", 1], lampe: 1, glas: 1 };
const palettes = composePalettes({ [PALETTE_FILE]: { schemaVersion: 1, palettes: { blass: PALE, kalk: { base: "blass", putz: ["#c8ffe8", 1.4] }, moos: { base: "blass", putz: ["#80ff80", 1] } }, rules: [{ palette: "blass" }, { palette: "kalk", when: { flag: "kalk" } }, { palette: "moos", when: { flag: "moos" } }] } });
const LIME = linearOf("#c8ffe8").map((v) => v * 1.4), MOSS = [...linearOf("#80ff80")];
const stateOf = (...flags: string[]) => ({ flags: new Set(flags), inventory: new Map<string, number>() });

/** Das echte Lichtpaket, Räume aus `homes` haben eine Farbwelt */
async function setup(t: TestContext, flags: string[], homes: readonly string[]) {
  noCanvas(t);
  t.mock.method(console, "warn", () => {});
  const errors = t.mock.method(console, "error", () => {}).mock, gpu = await createFakeGpu(), { scene, renderer, camera } = gpu;
  await prepareLight(ROOMS.map((r) => withPalette(r, homes.includes(r.room) ? "blass" : undefined)), {}, palettes); t.after(() => setLitRooms(ROOMS));
  const runtime = { state: stateOf(...flags) }, stage = createStage({ scene, content, worlds, assets: assetsOf(FIRST), rooms: [FIRST], bakedRoom: () => true, onHit() {} }), baked = new Map([[FIRST, lightOf(FIRST)]]);
  stage.show([FIRST]);
  const ctx = { host: { runtime }, stage, held: createHeldPlaces(), scene, renderer, baked, pipeline: { scenePass: pass(scene, camera) as unknown as PassNode, followLight() {} }, events: createEventBus<SceneEvents>() } as unknown as WorldContext;
  const all = runFeatures(ctx, { light }), tick = () => { all.update({ dt: 0.1, time: 0 }); gpu.draw(); };
  const come = (room: string) => { baked.set(room, lightOf(room)); stage.add(room, assetsOf(room)); all.enter(room); }, go = (room: string) => { all.leave(room); stage.remove(room); };
  const tone = (room: string, name: "putz" | "stein" = "putz") => stage.library(room).params(name).tint.value.toArray();
  return { gpu, stage, runtime, all, tick, come, go, tone, problems: () => errors.calls.map((c) => String(c.arguments[0])).filter((m) => /feature\.|light\./.test(m)) };
}

test("FA-E-55: Der Putz wechselt mit der Farbwelt im selben Bild, ohne neues Programm, `stein` bleibt, und ohne Angabe ist er wieder ungetönt", async (t) => {
  const { gpu, runtime, tick, tone, problems } = await setup(t, [], [FIRST]);
  assert.deepEqual(tone(FIRST), PLAIN);
  await gpu.compile(); tick();
  const fresh = await gpu.count(() => {
    for (const [flag, want] of [["kalk", LIME], ["moos", MOSS], ["", PLAIN], ["kalk", LIME]] as const) {
      runtime.state = stateOf(flag); tick();
      assert.deepEqual(tone(FIRST), want, flag); assert.deepEqual(tone(FIRST, "stein"), PLAIN, flag);
    }
  });
  assert.deepEqual(fresh, { pipelines: 0, modules: 0, nodes: 0 });
  assert.deepEqual(problems(), []);
});

test("FA-E-55: Stehen zwei Räume zugleich, bekommt nur der mit Farbwelt den Ton, der andere, die Türen und die Figuren nicht", async (t) => {
  const { stage, runtime, tick, come, tone, problems } = await setup(t, ["kalk"], [FIRST]);
  assert.deepEqual(tone(FIRST), LIME, "ein geladener Spielstand steht gleich richtig");
  come(NEXT); stage.show([FIRST, NEXT], { all: true }); tick();
  const tones = () => [FIRST, NEXT, "doors", "shared"].map((r) => tone(r));
  assert.deepEqual(tones(), [LIME, PLAIN, PLAIN, PLAIN]);
  runtime.state = stateOf("moos"); tick();
  assert.deepEqual(tones(), [MOSS, PLAIN, PLAIN, PLAIN]);
  assert.deepEqual(problems(), []);
});

test("FA-E-55: Geht ein Raum, nimmt er den Ton mit: Der nächste auf demselben Platz hat keinen, wenn er keine Farbwelt hat", async (t) => {
  const { stage, runtime, tick, come, go, tone, problems } = await setup(t, ["kalk"], [NEXT]);
  come(NEXT); tick();
  const used = stage.library(NEXT);
  assert.deepEqual(tone(NEXT), LIME);
  go(NEXT);
  come("galerie"); tick();
  assert.equal(stage.library("galerie"), used, "derselbe Platz");
  assert.deepEqual(tone("galerie"), PLAIN);
  runtime.state = stateOf("moos"); tick();
  assert.deepEqual(tone("galerie"), PLAIN, "auch nach dem nächsten Wechsel");
  assert.deepEqual(problems(), []);
});

test("FA-E-55: Kein Raum von Demo, Prolog und Kapitel 1 rührt den Putz an, in keiner Farbwelt", () => {
  let checked = 0;
  for (const game of [GAMES.demo, GAMES.hauptspiel, GAMES.kapitel1]) {
    const { rooms, world } = loadGame(game), all = composePalettes(world.files), lit = lightRooms(rooms);
    for (const [name, palette] of all.palettes) {
      assert.equal(palette.plaster, undefined, name);
      const now = createPaletteSwitch({ ...all, rules: [{ palette: name }] }, lit, () => stateOf());
      now.update();
      for (const values of lit) { now.followPlaster(values, () => assert.fail(`${values.room}, ${name}`))(); checked += hasPalette(values) ? 1 : 0; }
    }
  }
  assert.ok(checked > 10, String(checked));
});
