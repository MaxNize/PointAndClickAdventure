// Figuren und Gegenstände je Raum: Raum kommt, geht, kommt wieder. Gezählt wird auf der nachgebauten Grafikkarte.
import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { createEventBus } from "@engine/core/runtime/events.ts";
import type { Material, Mesh, Object3D } from "three/webgpu";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { settleShaders } from "../render/sameShaders.ts";
import { createActors } from "./actors.ts";
import { indexNodes, type LoadedAsset } from "./assets.ts";
import type { FigureSpec } from "./characterRig.ts";
import type { SceneEvents } from "./context.ts";
import type { NightLook } from "./nightLook.ts";
import { noCanvas } from "./noCanvas.ts";
import { createRoomExit } from "./roomExit.ts";
import { createStage } from "./stage.ts";
import { asset, assetsOf } from "./testAssets.ts";
import { body, spec } from "./testFigure.ts";
import { content, newRuntime, worlds } from "./testWorld.ts";

const FIRST = "foyer", ROOM = "werkstatt", GUEST = "kolben", NOTHING = { pipelines: 0, modules: 0, nodes: 0 };
const NIGHT = { stages: { fremd: { rim: 1, crease: 1 }, angesprochen: { rim: 1, crease: 1 }, bekannt: { rim: 1, crease: 1 } }, wave: { seconds: [1, 1], delay: 0, edge: 0.1, glow: 1 }, eyes: { spacing: 0.5, size: 0.1, glow: 1, breath: { depth: 0, seconds: 1 } }, flash: 0, tones: { figur: 0 } } as unknown as NightLook;

/** Der Gast steht in der Rotunde und in der Werkstatt und ist auch die Spielfigur: dreimal dieselben Netze. */
async function setup(t: TestContext) {
  noCanvas(t);
  const errors = t.mock.method(console, "error", () => {}).mock, gpu = await createFakeGpu(), { scene, renderer, camera } = gpu;
  settleShaders(renderer);
  const { root, clips } = body(), figure: LoadedAsset = { root, node: indexNodes(root), clips };
  let freed = 0;
  root.traverse((o) => { o.frustumCulled = false; if ((o as Mesh).isMesh) { o.userData.dark = "figur-hell"; ((o as Mesh).material as Material).name = "mat:figur-stoff"; (o as Mesh).geometry.addEventListener("dispose", () => { freed++; }); } });
  const things = new Map([[GUEST, figure], ...[...content.items.keys()].map((id) => [id, asset("messing")] as const)]);
  const figures = new Map<string, FigureSpec>([[GUEST, spec({ acquaintance: { soul: "leuchten-gold", met: { flag: "x" }, known: { flag: "y" } } })]]);
  const stage = createStage({ scene, content, worlds, assets: assetsOf(FIRST), rooms: [FIRST], bakedRoom: () => true, onHit() {} }), host = createRuntimeHost(newRuntime(FIRST));
  const actors = createActors({ host, stage, events: createEventBus<SceneEvents>(), assets: things, players: [GUEST], figures, nightLook: NIGHT, camera }), exit = createRoomExit(stage, renderer, { actors });
  stage.show([FIRST]); actors.refresh();
  const draw = async () => { await gpu.compile(); gpu.draw(); actors.update(0.1); gpu.draw(); };
  await draw();
  const come = async () => { stage.add(ROOM, assetsOf(ROOM)); actors.enter(ROOM, things); stage.show([FIRST, ROOM], { all: true }); actors.refresh(); await draw(); };
  const go = () => { stage.show([FIRST]); exit.leave(ROOM); gpu.draw(); actors.update(0.1); };
  return { gpu, stage, actors, things, come, go, errors, freed: () => freed, root: actors.view(`figur-${GUEST}`, FIRST)!.root.parent! };
}

test("FA-E-31: Solange ein Raum Stück für Stück entsteht, ist keine seiner Figuren und keiner seiner Gegenstände zu sehen", async (t) => {
  const { stage, actors, things, root } = await setup(t), before = new Set(root.children);
  stage.add(ROOM, assetsOf(ROOM));
  const steps = actors.entering(ROOM, things);
  let pieces = 0;
  for (let step = steps.next(); !step.done; step = steps.next()) {
    pieces++;
    for (const o of root.children) if (!before.has(o)) assert.equal(o.visible, false, step.value);
  }
  assert.ok(pieces > 0);
});

test("FA-E-35: Figuren je Raum: kommen, gehen und kommen wieder, ohne neue Programme, und nichts bleibt liegen", async (t) => {
  const { gpu, stage, actors, come, go, root, freed } = await setup(t), key = `figur-${GUEST}`, alone = root.children.length;
  await come(); go();
  const rest = { ...gpu.live };
  assert.equal(root.children.length, alone);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(await gpu.count(come), NOTHING, `Besuch ${i + 1}`);
    assert.ok(root.children.length > alone && gpu.live.buffers > rest.buffers);
    const here = actors.view(key, ROOM)!, { x, y } = stage.plan(ROOM).def.characters!.find((c) => c.character === GUEST)!;
    assert.ok(here.root.position.distanceTo(stage.plan(ROOM).frame.toWorld([x, y])) < 1e-6, "steht an ihrem Platz");
    go();
    assert.equal(actors.view(key, ROOM), undefined);
    assert.deepEqual([{ ...gpu.live }, root.children.length], [rest, alone], `nach Besuch ${i + 1}`);
  }
  assert.ok(actors.view(key, FIRST), "Dieselbe Figur in der Rotunde bleibt stehen");
  assert.equal(freed(), 0, "und mit ihr die Netze, die alle drei teilen");
});

test("FA-E-35: Figuren je Raum: Aussehen und feste Stufe gelten auch für eine Figur, die später kommt", async (t) => {
  const { actors, come, stage } = await setup(t), shown = (room: string) => { const names: string[] = []; actors.view(`figur-${GUEST}`, room)!.root.traverseVisible((o) => { names.push(o.name); }); return names; };
  actors.setLook("dunkel"); actors.fixStage(0);
  const { dark } = stage.library("shared").params("figur-stoff"), before = dark.value;
  assert.equal(before, 1);
  await come();
  assert.deepEqual(shown(ROOM), shown(FIRST));
  assert.equal(dark.value, before, "Eine neue Figur stellt die anderen nicht um");
});

test("FA-E-31: Entsteht ein Raum Stück für Stück, bleibt die Farbe aller anderen Figuren in jedem Bild dazwischen, auch wenn er abbricht", async (t) => {
  const { stage, actors, things } = await setup(t), { dark } = stage.library("shared").params("figur-stoff");
  stage.add(ROOM, assetsOf(ROOM));
  for (const [look, value] of [["dunkel", 1], ["farbig", 0]] as const) {
    actors.setLook(look);
    const steps = actors.entering(ROOM, things), seen: number[] = [];
    let step = steps.next();
    for (; !step.done; step = steps.next()) { seen.push(dark.value); if (seen.length === 2) break; }
    steps.return(undefined as never);
    assert.deepEqual([seen, dark.value], [[value, value], value], look);
  }
});

test("FA-E-35: Figuren je Raum: Nach dem Gehen hält niemand sie fest, und zweimal kommen geht nicht", async (t) => {
  const { actors, things, come, go, errors } = await setup(t);
  await come();
  assert.throws(() => actors.enter(ROOM, things), /actors\.room-twice/);
  const seen = new WeakRef<Object3D>(actors.view(`figur-${GUEST}`, ROOM)!.root);
  go();
  errors.resetCalls();
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void;
  for (let i = 0; i < 8 && seen.deref(); i++) { await new Promise((next) => setTimeout(next, 10)); collect(); }
  assert.ok(!seen.deref(), "Jemand hält die Figur fest");
});
