import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Color, Object3D, type Node, type PassNode } from "three/webgpu";
import { pass } from "three/tsl";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime, type Runtime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import { GAMES } from "../../../tools/lib/games.mjs";
import { setBeginning } from "../../app/beginning.ts";
import { readGameOptions } from "../../app/options.ts";
import { prepareLight } from "../../app/roomLight.ts";
import { createRuntimeHost } from "../../app/runtimeHost.ts";
import type { SceneEvents, WorldContext } from "../../world/context.ts";
import { createHeldPlaces } from "../../world/held.ts";
import { openingOf } from "../../world/layer.ts";
import { loadGame } from "../../world/loadGame.ts";
import { noCanvas } from "../../world/noCanvas.ts";
import { createLibrary, type MaterialName } from "../../materials/library.ts";
import { EDGE, edgeColor } from "../../materials/surface.ts";
import { composePalettes, factorOf, type Palettes, type Role } from "../../world/palettes.ts";
import { runFeatures } from "../../world/runFeatures.ts";
import { createStage } from "../../world/stage.ts";
import { assetsOf } from "../../world/testAssets.ts";
import { content, worlds } from "../../world/testWorld.ts";
import light from "./index.ts";
import { createPaletteSwitch, dyeBaked, ink, layerTints, withPalette } from "./palette.ts";
import { setLitRooms } from "./rooms.ts";
import { lightOf } from "./testLight.ts";
import { ROOMS } from "./testRooms.ts";
import type { LightSpec, RoomLight } from "./values.ts";

const HOME = "albedo", WINTER = "albedo-winter", OLD = "zeit.s1w6", NEW = "zeit.s1w19", BEGUN = "kapitel1.begonnen";
const kapitel1 = composePalettes(loadGame(GAMES.kapitel1).world.files);
const stateOf = (...flags: string[]) => ({ flags: new Set(flags), inventory: new Map<string, number>() });

const FIRST = "foyer", NEXT = "werkstatt";
/** Lampen eines Raums mit Rollen: das Hauptlicht `sonne`, ein Streiflicht der Figuren `himmel`, der Rest ohne */
const rolesOf = (r: RoomLight, home = HOME): RoomLight => withPalette({
  ...r, lights: r.lights.map((l) => (l.shadow ? { ...l, role: "sonne" } : l) as LightSpec), figures: r.figures.map((l, i) => (i ? l : { ...l, role: "himmel" }) as LightSpec),
}, home);
const linear = (color: number, role?: Role, now = WINTER, home = HOME) => { const c = new Color(color).toArray(); return role ? c.map((v, i) => v * factorOf(kapitel1.palettes.get(now)!, kapitel1.palettes.get(home)!, role)[i]!) : c; };
const near = (a: readonly number[], b: readonly number[], what: string) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]!) < 1e-6, `${what}: ${a.join()} statt ${b.join()}`));

/** Läuft mit dem echten Lichtpaket. `asked` zählt, wie oft jemand den Spielstand liest. `game`: echte Laufzeit und Farbwelten eines Spiels statt `flags`. */
async function setup(t: TestContext, flags: string[], rooms = ROOMS.map((r) => rolesOf(r)), game?: { runtime: Runtime; palettes: Palettes }) {
  noCanvas(t);
  t.mock.method(console, "warn", () => {});
  const errors = t.mock.method(console, "error", () => {}).mock, gpu = await createFakeGpu(), { scene, renderer, camera } = gpu;
  await prepareLight(rooms, {}, game?.palettes ?? kapitel1); t.after(() => setLitRooms(ROOMS));
  const now = { state: stateOf(...flags), asked: 0 }, runtime = { get state() { now.asked++; return game?.runtime.state ?? now.state; } };
  const stage = createStage({ scene, content, worlds, assets: assetsOf(FIRST), rooms: [FIRST], bakedRoom: () => true, onHit() {} }), baked = new Map([[FIRST, lightOf(FIRST)]]);
  stage.show([FIRST]);
  const ctx = { host: { runtime }, stage, held: createHeldPlaces(), scene, renderer, baked, pipeline: { scenePass: pass(scene, camera) as unknown as PassNode, followLight() {} }, events: createEventBus<SceneEvents>() } as unknown as WorldContext;
  const all = runFeatures(ctx, { light }), tick = () => { all.update({ dt: 0.1, time: 0 }); gpu.draw(); };
  const come = async (room: string, dress: (group: Object3D) => void = () => {}) => { const file = lightOf(room); file.file.probeData[0]!.fill(1); baked.set(room, file); stage.add(room, assetsOf(room)); dress(stage.room(room).group); all.enter(room); await gpu.compile(); tick(); tick(); };
  const values = (room: string) => rooms.find((r) => r.room === room)!;
  /** Hauptlicht des Raums auf seinem Platz, linear. Das Hauptlicht der Rotunde teilt sich den Platz nachts mit dem Mond, der ist hier aus. */
  const sun = (room: string) => { const spec = values(room).lights.find((l) => l.shadow)!; return { spec, now: stage.seat(room).lights.find((l) => l.name === spec.name)!.color.toArray() }; };
  return { gpu, stage, now, all, tick, come, sun, baked, problems: () => errors.calls.map((c) => String(c.arguments[0])).filter((m) => /feature\.|light\./.test(m)) };
}

test("FA-E-55: Ohne Farbwelt bleibt jeder Raum der Demo dasselbe Objekt, und keine Schicht wird gefärbt", () => {
  assert.ok(ROOMS.length >= 5);
  for (const r of ROOMS) {
    assert.equal(withPalette(r, undefined), r);
    assert.equal(layerTints(r, ["grund", "ruhe", ...r.lights.flatMap((l) => l.layer ?? [])]).size, 0, r.room);
    dyeBaked(r, { tint: () => assert.fail(r.room) }, { layers: [], probeData: [], doors: [] })();
    for (const l of [...r.lights, ...r.figures]) assert.deepEqual(ink(new Color(), l.color, l), new Color(l.color));
  }
});

test("FA-E-55: In der eigenen Farbwelt ist jede Farbe genau die geschriebene, in einer anderen die umgerechnete, ohne Rolle bleibt sie", () => {
  const room = rolesOf(ROOMS.find((r) => r.room === NEXT)!), now = { state: stateOf(BEGUN) }, palette = createPaletteSwitch(kapitel1, [room], () => now.state), colorOf = (l: LightSpec) => ink(new Color(), l.color, l).toArray();
  const lamps = [...room.lights, ...room.figures] as (LightSpec & { role?: Role })[];
  assert.equal(palette.update(), true);
  assert.equal(palette.now, HOME);
  for (const l of lamps) assert.deepEqual(colorOf(l), new Color(l.color).toArray(), l.name);
  now.state = stateOf(BEGUN, NEW);
  assert.equal(palette.update(), true);
  for (const l of lamps) near(colorOf(l), linear(l.color, l.role), l.name);
  near(ink(new Color(), room.ambient.sky, room.ambient).toArray(), linear(room.ambient.sky, "schatten"), "Grundlicht");
  near(ink(new Color(), room.picture.haze, room.picture).toArray(), linear(room.picture.haze, "dunst"), "Dunst");
  assert.ok(lamps.some((l) => l.role) && lamps.some((l) => !l.role));
  now.state = stateOf();
  palette.update();
  assert.equal(palette.now, "nigredo", "Vor dem Kapitel gilt die Farbwelt des Prologs");
  for (const l of lamps) near(colorOf(l), linear(l.color, l.role, "nigredo"), l.name);
  assert.equal(createPaletteSwitch({ ...kapitel1, rules: [] }, [room], () => assert.fail("Ohne Regeln fragt niemand")).update(), false);
});

test("FA-E-55: Grundlicht folgt `schatten`, eine Schicht ihrer Lampe, eine Schicht ohne Rolle und Lampen ohne gebackenes Licht zählen nicht", () => {
  const lamp = (name: string, more: object) => ({ name, type: "point", position: [0, 0, 0], color: 0xffffff, intensity: 1, ...more }) as unknown as LightSpec;
  const base = ROOMS[0]!, room = withPalette({ ...base, lights: [lamp("fenster", { role: "himmel", bake: "full" }), lamp("sonne", { role: "sonne", bake: "none", layer: "kessel" }), lamp("kessel", { layer: "kessel", bake: "full" }), lamp("abend", { role: "nacht", layer: "abend" })] }, HOME);
  createPaletteSwitch({ ...kapitel1, rules: [{ palette: WINTER }] }, [room], () => stateOf()).update();
  const by = (role: Role) => [...factorOf(kapitel1.palettes.get(WINTER)!, kapitel1.palettes.get(HOME)!, role)];
  assert.deepEqual([...layerTints(room, ["grund", "ruhe", "kessel", "abend"])], [["grund", by("schatten")], ["ruhe", by("himmel")], ["abend", by("nacht")]]);
});

test("FA-E-55: Ein geladener Spielstand im Winter steht beim ersten Aufbau in dessen Farben, ohne einen Wechsel", async (t) => {
  const { stage, sun, problems } = await setup(t, [BEGUN, NEW]), { spec, now } = sun(FIRST);
  assert.ok(stage.seat(FIRST).lights.length);
  near(now, linear(spec.color, "sonne"), "vor dem ersten Bild");
  assert.deepEqual(problems(), []);
});

test("FA-E-55: Altes Zeitflag weg und neues da im selben Bild gibt einen Wechsel, je Bild eine Frage, und er erreicht auch vorgeladene Räume mit denselben Lampen", async (t) => {
  const { gpu, stage, now, tick, come, sun, baked, problems } = await setup(t, [BEGUN, OLD]);
  await gpu.compile(); tick();
  const painted = ["nigredo", "albedo"].map((name) => Object.assign(new Object3D(), { name: `palette:${name}` })), seen = () => painted.filter((o) => o.visible).map((o) => o.name).join();
  now.state = stateOf();
  tick(); // Prolog
  await come(NEXT, (group) => { group.add(...painted); });
  assert.equal(seen(), "palette:nigredo");
  now.state = stateOf(BEGUN, OLD);
  tick();
  assert.equal(seen(), "palette:albedo");
  const lamps = [FIRST, NEXT].map((r) => stage.seat(r).lights), figures = stage.lights("shared"), saum = ROOMS.map((r) => rolesOf(r)).find((r) => r.room === FIRST)!.figures[0]!;
  for (const r of [FIRST, NEXT]) near(sun(r).now, linear(sun(r).spec.color), r);
  now.asked = 0;
  for (let i = 0; i < 5; i++) tick();
  assert.equal(now.asked, 5, "je Bild genau einmal gefragt");
  const steps = [stateOf(BEGUN), stateOf(BEGUN, NEW)], fresh = await gpu.count(() => { for (const s of steps) now.state = s; tick(); tick(); });
  assert.deepEqual(fresh, { pipelines: 0, modules: 0, nodes: 0 });
  for (const r of [FIRST, NEXT]) near(sun(r).now, linear(sun(r).spec.color, "sonne"), r);
  const by = factorOf(kapitel1.palettes.get(WINTER)!, kapitel1.palettes.get(HOME)!, "sonne");
  assert.deepEqual([...baked.get(NEXT)!.file.probeData[0]!.slice(0, 3)], [...new Float32Array(by)], "gebackenes Licht in den Messpunkten");
  assert.ok(figures.some((l) => l.color.toArray().every((v, i) => Math.abs(v - linear(saum.color, "himmel")[i]!) < 1e-6)), "Streiflicht der Figuren");
  assert.deepEqual([[FIRST, NEXT].map((r) => stage.seat(r).lights), stage.lights("shared")], [lamps, figures]);
  assert.deepEqual(problems(), []);
});

const edgeNow = () => edgeColor.value.toArray(), WARM = new Color(EDGE).toArray();

test("FA-E-55: Die Lichtkante wechselt mit der Farbwelt im selben Bild, ohne neues Programm, auch wenn kein Raum `look.palette` hat, und Aufräumen stellt die Vorgabe her", async (t) => {
  assert.equal(EDGE, 0xd98a62, "der Wert aus dem Artstyle");
  const { gpu, now, all, tick, problems } = await setup(t, [], [...ROOMS]), silver = kapitel1.palettes.get(HOME)!.edge!;
  assert.deepEqual(edgeNow(), WARM, "Prolog, auch wenn vorher ein anderes Spiel lief");
  await gpu.compile(); tick();
  const fresh = await gpu.count(() => {
    now.state = stateOf(BEGUN); tick(); assert.deepEqual(edgeNow(), [...silver], "Kapitel 1");
    now.state = stateOf(BEGUN, NEW); tick(); assert.deepEqual(edgeNow(), [...silver], "Winter erbt");
    now.state = stateOf(); tick(); assert.deepEqual(edgeNow(), WARM, "zurück im Prolog");
  });
  assert.deepEqual(fresh, { pipelines: 0, modules: 0, nodes: 0 });
  now.state = stateOf(BEGUN); tick();
  all.dispose();
  assert.deepEqual(edgeNow(), WARM, "aufgeräumt");
  assert.deepEqual(problems(), []);
});

test("FA-E-55: Materialien von Räumen und Möbeln lesen dieselbe Lichtkante, Figuren und Glas haben keine", () => {
  const holds = (node: Node): boolean => node === (edgeColor as unknown) || [...node.getChildren()].some((c) => holds(c as Node)), library = createLibrary();
  const edged = (name: MaterialName) => { const { emissiveNode } = library.get(name) as { emissiveNode?: Node | null }; return !!emissiveNode && holds(emissiveNode); };
  assert.deepEqual((["messing", "gusseisen", "holz", "putz", "leuchten-gold"] as const).map(edged), [true, true, true, true, false]);
  assert.deepEqual((["figur", "figur-haar", "glas"] as const).map(edged), [false, false, false]);
});

/** Ein Spiel bis kurz vor `begin()`, wie in app/content.ts und app/startGame.ts. `search`: Adresse */
async function beforeStart(t: TestContext, name: "kapitel1" | "hauptspiel", search = "") {
  const { content: own, layer, world } = loadGame(GAMES[name]), options = readGameOptions(search), { startRoom, startSpawn } = own.game!, room = options.room ?? startRoom;
  const { runtime } = createRuntimeHost(createRuntime(own, { room, spawn: room === startRoom ? startSpawn : Object.keys(own.rooms.get(room)!.def.spawns)[0]! }));
  setBeginning(runtime, options, layer);
  const home = name === "hauptspiel" ? "vorlage" : HOME; // Der Prolog kennt nur seine eigenen Farbwelten
  const game = await setup(t, [], ROOMS.map((r) => rolesOf(r, home)), { runtime, palettes: { ...composePalettes(world.files), opening: openingOf(layer, own.game) } });
  const shows = (palette: string, when: string) => { const { spec, now } = game.sun(FIRST); near(now, linear(spec.color, "sonne", palette, home), `${name}${search} ${when}`); };
  return { ...game, runtime, layer, shows };
}

test("FA-E-55: Beginnt Kapitel 1 allein, steht der erste Raum schon hinter dem Titel in der Farbwelt des Kapitels, und der Start ändert daran nichts", async (t) => {
  const { gpu, runtime, layer, tick, shows, problems } = await beforeStart(t, "kapitel1");
  shows(HOME, "vor dem ersten Bild");
  assert.deepEqual(edgeNow(), [...kapitel1.palettes.get(HOME)!.edge!], "Lichtkante vor dem ersten Bild");
  await gpu.compile();
  for (let i = 0; i < 3; i++) { tick(); shows(HOME, "hinter dem Titel"); }
  assert.deepEqual([[...runtime.state.flags], [...runtime.state.inventory]], [[], []], "Der Spielstand beginnt erst mit dem Start");
  runtime.start();
  assert.ok(runtime.state.flags.has(layer!.since));
  tick(); shows(HOME, "nach dem Start");
  assert.deepEqual(problems(), []);
});

test("FA-E-55: Der Prolog beginnt in seiner Farbwelt, ein einzelner Raum und ein geladenes Spiel in der ihres Spielstands", async (t) => {
  const prolog = await beforeStart(t, "hauptspiel");
  prolog.shows("nigredo", "vor dem Start");
  prolog.runtime.start(); prolog.tick(); prolog.shows("nigredo", "nach dem Start");
  (await beforeStart(t, "kapitel1", `?flags=${NEW}`)).shows(WINTER, "vor dem Start");
  (await beforeStart(t, "kapitel1", `?room=lehrsaal&flags=${NEW}`)).shows(WINTER, "vor dem Start");
  const loaded = await beforeStart(t, "kapitel1"), load = (room: string, flags: string[]) => { applySavedState(loaded.runtime, { schemaVersion: 1, room, player: { x: 0, y: 0, facing: "front" }, flags, inventory: [] }); loaded.tick(); };
  load("lehrgang", [BEGUN, NEW]); loaded.shows(WINTER, "geladen im Startraum");
  load("zimmer", []); loaded.shows("nigredo", "geladen vor dem Kapitel");
});
