// Figuren und Gegenstände je Raum: Raum kommt, geht, kommt wieder. Gezählt wird auf der nachgebauten Grafikkarte.
import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test, type TestContext } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { SkinnedMesh, type Material, type Mesh, type Object3D } from "three/webgpu";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { coverOf } from "../render/casterCovers.ts";
import { settleShaders } from "../render/sameShaders.ts";
import { createActors } from "./actors.ts";
import { indexNodes, type LoadedAsset } from "./assets.ts";
import type { FigureSpec } from "./characterRig.ts";
import type { SceneEvents } from "./context.ts";
import { nightLookSchema } from "./nightLook.ts";
import { isSnowy } from "../materials/settled.ts";
import { SNOW_BED } from "../materials/snowBed.ts";
import { noCanvas } from "./noCanvas.ts";
import { createRoomExit } from "./roomExit.ts";
import { createStage } from "./stage.ts";
import { asset, assetsOf } from "./testAssets.ts";
import { body, spec } from "./testFigure.ts";
import { content, newRuntime, worlds } from "./testWorld.ts";

const FIRST = "foyer", ROOM = "werkstatt", GUEST = "kolben", NOTHING = { pipelines: 0, modules: 0, nodes: 0 };
const STUFFS = new Map([["staub", { color: "#9a9186", dark: "#3b3630", cracks: { scale: 42, ahead: 0.4 }, edge: { width: 0.05, ragged: 0.07, plates: 0.25 }, dust: { perM2: 1, size: [0.002, 0.007] as [number, number], fall: 1, wind: [0, 0] as [number, number] }, cloud: 0.3 }]]);
const NIGHT = nightLookSchema.parse(JSON.parse(readFileSync(new URL("../../world3d/figurenlook/stufen.json", import.meta.url), "utf8")));

/** Der Gast steht in der Rotunde und in der Werkstatt und ist auch die Spielfigur: dreimal dieselben Netze. */
async function setup(t: TestContext, worldsNow: typeof worlds = worlds) {
  noCanvas(t);
  const errors = t.mock.method(console, "error", () => {}).mock, gpu = await createFakeGpu(), { scene, renderer, camera } = gpu;
  settleShaders(renderer);
  const { root, clips } = body(), figure: LoadedAsset = { root, node: indexNodes(root), clips };
  // Ein zweites Stück am selben Skelett, damit die Figur einen Schattenkörper hat (shadowBody.ts)
  const skin = root.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh, second = new SkinnedMesh(skin.geometry.clone(), (skin.material as Material).clone());
  second.bind(skin.skeleton, skin.bindMatrix); skin.parent!.add(second);
  let freed = 0;
  root.traverse((o) => { o.frustumCulled = false; if ((o as Mesh).isMesh) { o.userData.dark = "figur-hell"; ((o as Mesh).material as Material).name = "mat:figur-stoff"; (o as Mesh).geometry.addEventListener("dispose", () => { freed++; }); } });
  const things = new Map([[GUEST, figure], ...[...content.items.keys()].map((id) => [id, asset("messing")] as const)]);
  const figures = new Map<string, FigureSpec>([[GUEST, spec({ acquaintance: { soul: "leuchten-gold", met: { flag: "x" }, known: { flag: "y" } } })]]);
  const stage = createStage({ scene, content, worlds: worldsNow, assets: assetsOf(FIRST), rooms: [FIRST], bakedRoom: () => true, stuffs: STUFFS, onHit() {} }), host = createRuntimeHost(newRuntime(FIRST));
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

test("FA-E-33, FA-E-35: Jede Figur hat genau einen Schattenkörper. Er kommt und geht mit ihr, auch wenn der Raum abbricht", async (t) => {
  const { stage, actors, things, come, go, root } = await setup(t), casts = () => { let n = 0; root.traverse((o) => { if (coverOf(o)) n++; }); return n; }, before = casts();
  assert.equal(before, 2, "Spielfigur und Gast im ersten Raum");
  await come(); assert.equal(casts(), 3); go(); assert.equal(casts(), before);
  stage.add(ROOM, assetsOf(ROOM));
  const steps = actors.entering(ROOM, things);
  while (casts() === before) assert.ok(!steps.next().done);
  steps.return(undefined as never);
  assert.equal(casts(), before, "abgebrochen");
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

/** Dieselbe Welt, in der Werkstatt schneit es */
const snowing = new Map([...worlds].map(([id, w]) => [id, id === ROOM ? { ...w, emitters: { ...w.emitters, schnee: { effect: "snow" as const, node: "emit:x", rate: 1, figures: 0.5 } } } : w]));

test("FA-E-82: Eine Figur kommt erst in die Szene, wenn feststeht, wo auf ihr Schnee liegen kann. Bricht der Raum davor ab, bleibt nichts von ihr", async (t) => {
  const { stage, actors, things, root } = await setup(t, snowing), { root: fresh, clips } = body(), before = root.children.length;
  let freed = 0;
  fresh.traverse((o) => { if ((o as Mesh).isMesh) { ((o as Mesh).material as Material).name = "mat:figur-stoff"; (o as Mesh).geometry.addEventListener("dispose", () => { freed++; }); } });
  const later = new Map([...things, [GUEST, { root: fresh, node: indexNodes(fresh), clips }]]), bare = () => { let n = 0; root.traverse((o) => { const m = o as Mesh; if (m.isMesh && isSnowy((m.material as Material).name.replace("-schnee", "")) && !m.geometry.hasAttribute(SNOW_BED)) n++; }); return n; };
  stage.add(ROOM, assetsOf(ROOM));
  const broken = actors.entering(ROOM, later); let step = broken.next();
  for (; !step.done && step.value !== "Körper"; step = broken.next());
  assert.equal(step.done, false); broken.return(undefined as never);
  assert.deepEqual([root.children.length, freed > 0], [before, true]);
  const names: string[] = []; for (const name of actors.entering(ROOM, later)) { names.push(name); assert.equal(bare(), 0, name); }
  assert.ok(names.some((n) => n.startsWith("Schneefläche")) && root.children.length > before);
});

test("FA-E-82: Beim ersten Schnee übersetzt die Grafik nichts mehr: Der Gast trägt seine Fassung schon, die Spielfigur hält ihre bereit", async (t) => {
  const plain = await setup(t); assert.equal(plain.actors.view("player")!.snow, undefined, "ohne solchen Raum gibt es keinen");
  const { gpu, stage, actors, come, root } = await setup(t, snowing), spare: Object3D[] = [];
  const names = () => { const all = new Set<string>(); root.traverse((o) => { const m = (o as Mesh).material as Material | undefined; if (m?.name.endsWith("-schnee")) all.add(m.name); }); return all.size; };
  assert.equal(names(), 0, "vor dem Raum");
  await come(); stage.setActive(ROOM);
  root.traverse((o) => { if (o.name.endsWith("-schnee")) spare.push(o); });
  assert.ok(spare.length > 0 && spare.every((o) => !o.visible));
  // Wie das Aufwärmen: Ausgeblendetes einmal mitzeichnen
  for (const o of spare) o.visible = true; await gpu.compile(); gpu.draw(); for (const o of spare) o.visible = false;
  assert.deepEqual(await gpu.count(async () => { for (const key of ["player", `figur-${GUEST}`]) actors.view(key, ROOM)!.snow!.set(0.5); await gpu.compile(); gpu.draw(); }), NOTHING);
});

test("FA-E-82: Schneit es ohne `figures`, ändert sich an keiner Figur ein Material", async (t) => {
  const bare = new Map([...snowing].map(([id, w]) => [id, id === ROOM ? { ...w, emitters: { ...w.emitters, schnee: { effect: "snow" as const, node: "emit:x", rate: 1 } } } : w]));
  const { stage, actors, come, root } = await setup(t, bare);
  const worn = () => { const all = new Map<Mesh, Material>(); root.traverse((o) => { const m = o as Mesh; if (m.isMesh) all.set(m, m.material as Material); }); return all; };
  const before = worn();
  await come(); stage.setActive(ROOM); actors.refresh(); actors.update(0.1);
  for (const key of ["player", `figur-${GUEST}`]) assert.equal(actors.view(key, ROOM)!.snow, undefined, key);
  const after = worn();
  assert.equal([...before].filter(([mesh, material]) => after.get(mesh) !== material).length, 0);
  assert.ok([...after].every(([mesh, material]) => !material.name.endsWith("-schnee") && !mesh.geometry.hasAttribute(SNOW_BED)));
});

test("FA-E-77, FA-E-91: Beginnt eine Figur zu zerfallen, übersetzt die Grafik nichts mehr. Ohne Eintrag gibt es keinen Zwilling, und mit dem Raum gehen alle", async (t) => {
  const twins = (root: Object3D) => { const all: Object3D[] = []; root.traverse((o) => { if (o.name.includes("-aufloesen")) all.push(o); }); return all; };
  const plain = await setup(t); await plain.come(); assert.equal(twins(plain.root).length, 0, "ohne Eintrag");
  const dissolves = Object.fromEntries([GUEST, "player"].map((actor) => [actor, { actor, to: "staub", from: "oben" as const, sec: 4 }]));
  const { gpu, stage, come, go, root } = await setup(t, new Map([...worlds].map(([id, w]) => [id, id === ROOM ? { ...w, dissolves } : w])));
  assert.equal(twins(root).length, 0, "vor dem Raum");
  await come(); stage.setActive(ROOM);
  const spare = twins(root), room = stage.room(ROOM);
  assert.ok(spare.length > 1 && spare.every((o) => !o.visible));
  for (const o of spare) o.visible = true; await gpu.compile(); gpu.draw(); for (const o of spare) o.visible = false;
  const at = async (level: number) => { for (const who of Object.keys(dissolves)) room.dissolves.force(who, level); stage.update(0, 0); await gpu.compile(); gpu.draw(); };
  assert.deepEqual(await gpu.count(async () => { for (const level of [0.2, 0.7, 1, 0]) await at(level); }), NOTHING);
  await at(0.5); assert.ok(spare.every((o) => o.visible));
  stage.setActive(FIRST); go();
  assert.equal(twins(root).length, 0, "nach dem Raum");
  root.traverse((o) => { if ((o as Mesh).isMesh) assert.ok(o.layers.mask & 1 || o.userData.target !== undefined || coverOf(o), `${o.name} bleibt verschwunden`); });
});
