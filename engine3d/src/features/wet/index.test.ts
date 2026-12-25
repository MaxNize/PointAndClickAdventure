// Der nasse Boden im Spiel, ohne Grafikkarte: Spielstand, Szenen, Füße und Mopp rein, Karte und Glanz raus. Und was beim Gehen bleibt.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { Group, Mesh, type Object3D } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import type { FloorMap } from "../../render/floorMap.ts";
import type { SceneEvents, WorldContext } from "../../world/context.ts";
import { floorWet } from "../../world/floorSchema.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { runFeatures } from "../../world/runFeatures.ts";
import type { StageRoom } from "../../world/stage.ts";
import { worlds } from "../../world/testWorld.ts";
import wet from "./index.ts";

const POLISH = 0.8, MATT = 0.4, FPS = 30;
const WET = floorWet.parse({
  when: { not: { flag: "abend" } }, matt: MATT, prints: 20,
  dry: { when: { any: [{ not: { flag: "betreten" } }, { flag: "szene.ankunft" }] }, area: [[600, 400], [1000, 400], [1000, 800], [600, 800]] },
  mop: { actor: "putzer", node: "anchor:mopp", width: 0.4 },
});
type Game = { flags?: string[]; scene?: string; visible?: boolean };

/** Der Raum ist gedreht und verschoben wie der Korridor. Orte in seinen Einheiten. */
function game(t: TestContext, { flags = ["betreten"], scene, visible = true }: Game = {}, finish: object | null = { polish: POLISH, reflect: "alles", wet: WET }) {
  t.mock.method(console, "error", (m: unknown) => { throw new Error(String(m)); });
  const world = { ...worlds.get("foyer")!, floor: finish ?? undefined }, frame = createRoomFrame({ ...world.frame, position: [1.62, 0.5, -12.1], rotationY: -90 }), heard = { on: 0 };
  Object.assign(world, { frame: { ...world.frame, position: [1.62, 0.5, -12.1], rotationY: -90 } });
  const bus = <T extends object>() => { const b = createEventBus<T>(), on = b.on.bind(b) as (type: string, f: unknown) => () => void; return Object.assign(b, { on: (type: string, f: unknown) => { heard.on++; const off = on(type, f); return () => { heard.on--; off(); }; } }) as typeof b; };
  const state = { flags: new Set(flags), inventory: new Map<string, number>(), cutscenes: scene ? [scene] : [] }, events = bus<SceneEvents>(), core = bus<{ cutsceneEnded: { cutscene: string; skipped: boolean } }>();
  const maps = new Map<StageRoom, FloorMap>(), rooms = new Map<string, StageRoom>(), figure = new Group(), mop = Object.assign(new Mesh(), { name: "anchor:mopp" });
  figure.add(mop);
  const ctx = { stage: { rooms, room: (id: string) => rooms.get(id)!, marks: { names: new Set<string>() } }, host: { runtime: { state, events: core } }, events, floors: { set(r: StageRoom, m?: FloorMap) { if (m) maps.set(r, m); else maps.delete(r); } }, actor: (key: string) => (key === "figur-putzer" ? { root: figure } : undefined) };
  const all = runFeatures(ctx as unknown as WorldContext, { wet });
  const come = (shown = visible) => {
    const shell = new Group().add(Object.assign(new Mesh(), { userData: { polish: POLISH } })), group = Object.assign(new Group(), { visible: shown });
    rooms.set("foyer", { id: "foyer", world, frame, group, asset: (id: string) => (id === "foyer-huelle" ? { root: shell } : undefined) } as unknown as StageRoom);
    all.enter("foyer");
    return { room: rooms.get("foyer")!, shell };
  };
  const go = () => { all.leave("foyer"); rooms.delete("foyer"); };
  const { shell } = come(), at = (x: number, y: number) => frame.toWorld([x, y]).setY(0.5), map = () => maps.get(rooms.get("foyer")!)!;
  const read = (x: number, y: number, channel = 0) => { const { image, area } = map(), { data, width, height } = image.image as { data: Uint8Array; width: number; height: number }, p = at(x, y); return data[2 * (Math.floor(((p.x - area.x) / area.z) * width) + width * Math.floor(((p.z - area.y) / area.w) * height)) + channel]!; };
  return {
    state, events, core, maps, heard, figure, mop, come, go, at, map, rooms,
    run(seconds: number) { for (let i = 0; i < Math.max(1, Math.round(seconds * FPS)); i++) all.update({ dt: 1 / FPS, time: 0 }); },
    /** Nässe in der Mitte der Insel, daneben, und Druck eines Fußes */
    island: () => read(800, 600), beside: () => read(1400, 900), trace: (x = 1400, y = 900) => read(x, y, 1),
    polish: () => (shell.children[0] as Object3D).userData.polish as number,
    step(x = 1400, y = 900, high = 0) { const p = at(x, y); events.emit("footPlanted", { actor: "player", foot: "l", at: p.setY(p.y + high), yaw: 0 }); },
    skip() { state.cutscenes = []; core.emit("cutsceneEnded", { cutscene: "ankunft", skipped: true }); },
  };
}
const seen = (g: ReturnType<typeof game>) => [g.island(), g.beside(), Number(g.polish().toFixed(3))];
const NASS = [255, 255, POLISH], INSEL = [0, 255, POLISH], TROCKEN = [0, 0, Number((POLISH * MATT).toFixed(3))];

test("FA-E-42: Beim Kommen steht der Boden sofort so da, wie es der Spielstand sagt", (t) => {
  const cases: [Game, number[]][] = [[{ flags: [] }, INSEL], [{}, NASS], [{ scene: "ankunft" }, INSEL], [{ flags: ["betreten", "abend"] }, TROCKEN], [{ flags: ["abend"] }, TROCKEN]];
  for (const [start, want] of cases) { const g = game(t, start); assert.deepEqual(seen(g), want, JSON.stringify(start)); g.run(0.1); assert.deepEqual(seen(g), want, "und bleibt so"); assert.ok(g.map().image.version > 0); }
});

test("FA-E-42: Endet die Szene, schließt sich der Rest in 6 s, übersprungen ist alles sofort nass", (t) => {
  const g = game(t, { flags: [], scene: "ankunft" });
  g.run(1);
  g.state.flags.add("betreten"); g.run(2);
  assert.deepEqual(seen(g), INSEL, "Die Szene hält die Insel, auch wenn der Raum schon betreten ist");
  g.state.cutscenes = []; g.run(0.5);
  assert.ok(g.island() < 255);
  g.run(6);
  assert.deepEqual(seen(g), NASS);
  const h = game(t, { scene: "ankunft" });
  h.run(1); h.skip(); h.run(0);
  assert.deepEqual(seen(h), NASS);
});

test("FA-E-42: Am Abend trocknet der Boden vor den Augen in 20 s, ungesehen sofort, und der Glanz geht mit", (t) => {
  const g = game(t);
  g.run(0.5); g.state.flags.add("abend"); g.run(10);
  assert.ok(g.polish() < POLISH && g.polish() > POLISH * MATT);
  assert.ok(Math.abs((g.polish() / POLISH) * g.map().matt - MATT) < 1e-6, "Material und Karte zusammen lassen immer `matt` übrig");
  g.run(11);
  assert.deepEqual(seen(g), TROCKEN);
  g.state.flags.delete("abend"); g.run(7);
  assert.deepEqual(seen(g), NASS);
  const h = game(t, { visible: false });
  h.run(0.5); h.state.flags.add("abend"); h.rooms.get("foyer")!.group.visible = true; h.run(0);
  assert.deepEqual(seen(h), TROCKEN, "auch wenn Flag und Raum im selben Bild kommen");
});

test("FA-E-42: Füße drücken den Film weg, nur auf nassem Boden, nur auf seiner Höhe, und ein übersprungenes Gespräch wischt sie nicht weg", (t) => {
  const g = game(t);
  g.run(0.1); g.step(); g.run(0);
  assert.ok(g.trace() > 150 && g.beside() < 80);
  g.skip(); g.run(1);
  assert.ok(g.trace() > 150);
  g.run(20);
  assert.deepEqual([g.trace(), g.beside()], [0, 255], "nach `prints` Sekunden weg");
  g.step(1400, 900, 0.3); g.step(90000, 900); g.run(0.1);
  assert.equal(g.beside(), 255);
  const dry = game(t, { flags: ["betreten", "abend"] });
  dry.step(); dry.run(0.1);
  assert.equal(dry.trace(), 0);
});

test("FA-E-42: Der Mopp wischt, solange er den Boden berührt, und zieht keinen Streifen, wenn die Figur versetzt wird", (t) => {
  const g = game(t, { scene: "ankunft" }), drag = (from: number, to: number, high = 0.01) => { for (let x = from; x <= to; x += 20) { g.figure.position.copy(g.at(x, 600)).setY(0.5 + high); g.run(0); } };
  drag(640, 960, 0.1);
  assert.equal(g.island(), 0, "hängt in der Luft");
  g.figure.visible = false; drag(640, 960);
  assert.equal(g.island(), 0, "niemand da");
  g.figure.visible = true; drag(640, 660); drag(940, 960);
  assert.equal(g.island(), 0, "Sprung");
  drag(640, 960); g.run(0.1);
  assert.ok(g.island() > 200);
});

test("FA-E-42: Geht der Raum, gehen Karte, Textur und Zuhörer mit. Kommt er wieder, ist er ohne Abdrücke da", async (t) => {
  const g = game(t);
  let freed = 0;
  for (let i = 0; i < 2; i++) {
    g.step(); g.run(0.1);
    assert.ok(g.trace() > 150 && g.heard.on === 2);
    g.map().image.addEventListener("dispose", () => { freed++; });
    g.go();
    assert.deepEqual([g.maps.size, g.heard.on, freed], [0, 0, i + 1]);
    g.come(); g.run(0.1);
    assert.deepEqual([g.trace(), g.beside()], [0, 255]);
  }
  const held = new WeakRef<object>(g.rooms.get("foyer")!);
  g.go();
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void;
  for (let i = 0; i < 8 && held.deref(); i++) { await new Promise((next) => setTimeout(next, 20)); collect(); }
  assert.ok(!held.deref(), "Das Paket hält den Raum fest");
});

test("FA-E-42: Ohne `wet` tut das Paket nichts", (t) => {
  for (const finish of [null, { polish: POLISH, reflect: "alles" }]) { const g = game(t, {}, finish); g.run(0.1); assert.deepEqual([g.maps.size, g.heard.on, g.polish()], [0, 0, POLISH]); }
});
