import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { Bone, BoxGeometry, Group, Mesh, Skeleton, SkinnedMesh, Vector3, type Material, type Object3D, type PassNode } from "three/webgpu";
import { pass } from "three/tsl";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import { createLibrary } from "../../materials/library.ts";
import { RoomMaterial } from "../../materials/roomMaterial.ts";
import type { SceneEvents, WorldContext } from "../../world/context.ts";
import { createFigureSnow } from "../../world/figureSnow.ts";
import { createHeldPlaces } from "../../world/held.ts";
import { noCanvas } from "../../world/noCanvas.ts";
import { createRoomExit } from "../../world/roomExit.ts";
import { runFeatures } from "../../world/runFeatures.ts";
import { createStage } from "../../world/stage.ts";
import { assetsOf } from "../../world/testAssets.ts";
import { content, worlds } from "../../world/testWorld.ts";
import light from "./index.ts";
import { setLitRooms } from "./rooms.ts";
import { lightOf, words } from "./testLight.ts";
import { ROOMS, WERKSTATT } from "./testRooms.ts";
import type { LightSpec, RoomLight } from "./values.ts";

const FIRST = "foyer", ROOM = "werkstatt", NEXT = "galerie", NOTHING = { pipelines: 0, modules: 0, nodes: 0 };
async function setup(t: TestContext, rooms: readonly RoomLight[] = ROOMS, figure?: Object3D) {
  noCanvas(t);
  const warnings = t.mock.method(console, "warn", () => {}).mock;
  const errors = t.mock.method(console, "error", () => {}).mock, gpu = await createFakeGpu(), { scene, renderer, camera } = gpu;
  setLitRooms(rooms); if (figure) scene.add(figure);
  const stage = createStage({ scene, content, worlds, assets: assetsOf(FIRST), rooms: [FIRST], bakedRoom: () => true, onHit() {} }), baked = new Map([[FIRST, lightOf(FIRST)]]);
  stage.show([FIRST]);
  const scenePass = pass(scene, camera) as unknown as PassNode, held = createHeldPlaces(), events = createEventBus<SceneEvents>(), followed: boolean[] = [], ctx = { stage, held, scene, renderer, baked, pipeline: { scenePass, followLight: (on: boolean) => { followed.push(on); } }, events } as unknown as WorldContext;
  const all = runFeatures(ctx, { light }), exit = createRoomExit(stage, renderer, { features: all }), tick = () => { all.update({ dt: 0.1, time: 0 }); gpu.draw(); };
  await gpu.compile(); tick();
  const come = async (room: string) => { baked.set(room, lightOf(room)); stage.add(room, assetsOf(room)); all.enter(room); stage.show([FIRST, room], { all: true }); await gpu.compile(); tick(); tick(); };
  const go = (room: string) => { stage.show([FIRST]); exit.leave(room); baked.delete(room); tick(); tick(); };
  const problems = () => errors.calls.map((c) => String(c.arguments[0])).filter((m) => /feature\.|light\./.test(m));
  /** Node merkt sich zu jeder Meldung den Aufrufstapel, und der hält den Raum. */
  const forget = () => { errors.resetCalls(); warnings.resetCalls(); };
  return { gpu, stage, held, come, go, tick, forget, problems, all, baked, events, followed };
}

test("FA-E-34: Licht je Raum: kommt, geht, kommt wieder, ohne neue Programme, und auf der Grafikkarte bleibt nichts liegen", async (t) => {
  const { gpu, stage, come, go, problems } = await setup(t);
  await come(ROOM);
  const seat = stage.seat(ROOM), lamps = seat.lights, parts = [...seat.parts.values()];
  assert.ok(lamps.some((l) => l.intensity > 0) && parts.length >= 3, "Der Platz trägt Lampen, Licht und Spiegelung");
  go(ROOM);
  assert.ok(lamps.every((l) => l.intensity === 0), "Ein leerer Platz ist dunkel");
  // Die Schattenkarten des Platzes haben die Größe des letzten Raums, deshalb zählen Bildpunkte nur gegen denselben Raum.
  const rest = { ...gpu.live };
  for (const room of [ROOM, NEXT, ROOM]) {
    assert.deepEqual(await gpu.count(() => come(room)), NOTHING, room);
    assert.equal(stage.seat(room), seat);
    assert.deepEqual([seat.lights, [...seat.parts.values()]], [lamps, parts], "Lampen und Ziele sind dieselben Objekte");
    go(room);
    assert.deepEqual({ ...gpu.live, texels: 0 }, { ...rest, texels: 0 }, `nach ${room}`);
    if (room === ROOM) assert.equal(gpu.live.texels, rest.texels);
  }
  assert.deepEqual(problems(), []);
});

test("FA-E-40: Beginnt das Spiel in einem Raum ohne eigenes Licht, übersetzen seine Figuren nicht neu, sobald der erste Raum mit Spiegelung kommt", async (t) => {
  const figure = new Group(), material = new RoomMaterial();
  figure.add(new Mesh(undefined, material));
  const { come, stage } = await setup(t, ROOMS.filter((r) => r.room !== FIRST), figure), { envNode, bakedNode, version } = material;
  assert.ok(envNode && bakedNode, "leere Spiegelung und Messpunkte sind von Anfang an da");
  const doors = Object.values(worlds.get(FIRST)!.doors).flatMap((d) => stage.room(FIRST).asset(d.asset)?.root ?? []).flatMap((root) => { const all: RoomMaterial[] = []; root.traverse((o) => { const m = (o as Mesh).material; if (m instanceof RoomMaterial) all.push(m); }); return all; }), before = doors.map((m) => m.envNode);
  assert.ok(doors.length && doors.every((m) => m.envNode && m.bakedNode), "Türen ebenso");
  await come(ROOM);
  assert.ok(doors.every((m, i) => m.envNode === before[i]), "auch danach dieselbe Spiegelung"); // Die Testräume teilen sich Material mit den Türen, deshalb zählt hier nicht die Fassung.
  assert.deepEqual([material.envNode === envNode, material.bakedNode === bakedNode, material.version], [true, true, version]);
});

test("FA-E-82: Die Fassung mit Schnee nimmt dasselbe gebackene Licht wie das gewöhnliche Material, auch wenn das Licht die Figur schon kennt, und umgekehrt", async (t) => {
  const NAMES = ["figur-hell", "figur-stoff"] as const, library = createLibrary(), figure = new Group(), person = new Group(), skeleton = new Skeleton([new Bone()]);
  for (const name of NAMES) { const mesh = new SkinnedMesh(new BoxGeometry(), library.get(name)); mesh.bind(skeleton); mesh.visible = false; person.add(mesh); }
  figure.add(person);
  const snow = createFigureSnow(person, library), { come } = await setup(t, ROOMS, figure), of = (m: Material) => { const { bakedNode, allBaked, envNode } = m as RoomMaterial; return { bakedNode, allBaked, envNode }; };
  assert.ok(of(library.get("figur-hell")).bakedNode, "schon begrüßt");
  snow.prepare(false); await come(ROOM);
  for (const name of NAMES) assert.deepEqual(Object.entries(of(library.settled(name))).map(([key, v]) => [key, v === of(library.get(name))[key as "envNode"]]), [["bakedNode", true], ["allBaked", true], ["envNode", true]], name);
  // Umgekehrt: Der Schnee ist vorbereitet, bevor das Licht die Figur kennt
  const early = createLibrary(), other = new Group(), one = new Group(), coat = new SkinnedMesh(new BoxGeometry(), early.get("figur-hell")); coat.bind(skeleton); coat.visible = false; one.add(coat); other.add(one);
  createFigureSnow(one, early).prepare(false); assert.equal(of(early.settled("figur-hell")).bakedNode, null);
  await setup(t, ROOMS, other);
  assert.ok(of(early.settled("figur-hell")).bakedNode); assert.equal(of(early.settled("figur-hell")).bakedNode, of(early.get("figur-hell")).bakedNode);
});

test("FA-E-34: Licht je Raum: Nach dem Gehen hält das Licht den Raum nicht fest", async (t) => {
  const { stage, come, go, forget, problems } = await setup(t);
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void;
  await come(ROOM);
  const seen = new WeakRef<Object3D>(stage.room(ROOM).group);
  go(ROOM);
  assert.deepEqual(problems(), []);
  forget();
  for (let i = 0; i < 8 && seen.deref(); i++) { await new Promise((next) => setTimeout(next, 10)); collect(); }
  assert.ok(!seen.deref(), "Das Licht hält den Raum fest");
});

test("FA-E-34: Licht je Raum: Eine schon geleerte Lichtdatei meldet sich, der Raum bleibt stehen", async (t) => {
  const { stage, come, go, all, baked, problems } = await setup(t), used = lightOf(ROOM);
  await come(NEXT); go(NEXT);
  used.file.data = words(0); used.file.words32 = new Uint32Array();
  baked.set(ROOM, used); stage.add(ROOM, assetsOf(ROOM)); all.enter(ROOM);
  assert.match(problems().join(), /feature\.room-failed.*light\.file-used/);
  all.update({ dt: 0.1, time: 0 });
  assert.ok(stage.rooms.has(ROOM));
});

test("FA-E-34: Licht je Raum: Scheitert das Licht mittendrin, läuft das Spiel weiter, der Raum geht, und beim nächsten Mal leuchtet er", async (t) => {
  const { stage, come, go, all, baked, problems } = await setup(t), broken = lightOf(ROOM);
  Reflect.deleteProperty(broken.file, "entries"); // Lampen und Figurenlicht stehen da schon
  baked.set(ROOM, broken); stage.add(ROOM, assetsOf(ROOM)); all.enter(ROOM);
  assert.match(problems().join(), /^feature\.room-failed/);
  assert.ok(stage.seat(ROOM).lights.every((l) => l.intensity === 0), "Der Platz ist wieder leer");
  assert.doesNotThrow(() => go(ROOM));
  await come(ROOM);
  assert.ok(stage.seat(ROOM).lights.some((l) => l.intensity > 0));
  go(ROOM);
  assert.equal(problems().length, 1);
});

test("FA-E-34: Licht je Raum: Eine getragene Lampe geht mit ihrem Raum, und kommt er wieder, wartet sie auf „position“ und folgt der Hand, ohne neue Programme", async (t) => {
  const home = [2, 1, 2] as const, beam = { name: "strahl", type: "spot", carried: "splitter", bake: "none", shadow: true, position: home, target: [3, 1.9, 0], color: 0x8dffbd, intensity: 6 } as unknown as LightSpec;
  const { gpu, stage, held, come, go, tick, problems } = await setup(t, ROOMS.map((r) => (r === WERKSTATT ? { ...r, lights: [...r.lights.filter((l) => l.shadow).slice(0, 1), beam] } : r)));
  const at = () => stage.seat(ROOM).lights.find((l) => l.name === "strahl")!.position.toArray().map((v) => +v.toFixed(4));
  /** Jemand hält den Splitter, raumlokal an dieser Stelle. */
  const hold = (...p: [number, number, number]) => { const { group } = stage.room(ROOM); group.updateWorldMatrix(true, false); held.put(ROOM, "splitter", { at: group.localToWorld(new Vector3(...p)), ahead: new Vector3(0, 0, 1) }); tick(); };
  const visit = async () => { await come(ROOM); const start = at(); hold(4, 1.2, 1); hold(3, 1.2, 1); for (let i = 0; i < 40; i++) tick(); return [start, at()]; };
  assert.deepEqual(await visit(), [[...home], [3, 1.2, 1]]);
  const { lights } = stage.seat(ROOM);
  held.leave(ROOM); go(ROOM);
  assert.ok(lights.every((l) => l.intensity === 0), "Ein leerer Platz ist dunkel");
  const rest = { ...gpu.live };
  let again: number[][] = [];
  assert.deepEqual(await gpu.count(async () => { again = await visit(); }), NOTHING);
  assert.deepEqual(again, [[...home], [3, 1.2, 1]]);
  held.leave(ROOM); go(ROOM);
  assert.deepEqual(gpu.live, rest);
  assert.deepEqual(problems(), []);
});

test("FA-E-33: Blendet eine Lampe, erfährt es die Bildkette in jedem Bild, und nach dem Überspringen gilt es schon im Bild des Schnitts nicht mehr", async (t) => {
  const { stage, all, events, followed } = await setup(t), state = { flags: new Set(["foyer.tor-offen"]), inventory: new Map(), cutscenes: [] } as unknown as Parameters<typeof stage.catchUp>[0];
  const step = () => { stage.update(0.02, 1); all.update({ dt: 0.02, time: 1 }); return followed.at(-1); };
  assert.equal(step(), false);
  stage.sync(state);
  assert.deepEqual([step(), step()], [true, true]);
  all.update({ dt: 0, time: 1 });
  assert.equal(followed.at(-1), false, "Steht die Zeit, blendet nichts");
  stage.update(0.02, 1); stage.catchUp(state); events.emit("caughtUp", {}); all.update({ dt: 0.02, time: 1 });
  assert.equal(followed.at(-1), false);
});

test("FA-E-33: Nur im Bild eines Sprungs gilt für eine Figur schon das Licht ihres neuen Orts, sonst nach dem Zeichnen", async (t) => {
  const figure = new Group(), body = new Mesh(new BoxGeometry(0.2, 1, 0.2), new RoomMaterial());
  figure.add(body);
  const { stage, all, events } = await setup(t, ROOMS, figure), at = () => figure.children[0]!.matrixWorld.elements[12], step = () => { all.update({ dt: 0.02, time: 1 }); return at(); }, before = at();
  assert.ok(body.userData.probe && stage.rooms.has(FIRST));
  figure.position.x = 2;
  assert.equal(step(), before, "ohne Sprung");
  events.emit("caughtUp", {});
  assert.equal(step(), 2, "im Bild des Sprungs");
  figure.position.x = 3;
  assert.equal(step(), 2, "danach wieder nicht");
});

test("FA-E-41: Steht nach dem Überspringen alles am Ziel, leuchten die Lampen noch in demselben Bild so, sonst erst im nächsten Takt", async (t) => {
  const { stage, all, events } = await setup(t), state = { flags: new Set(["foyer.tor-offen"]), inventory: new Map(), cutscenes: [] } as unknown as Parameters<typeof stage.catchUp>[0];
  const powers = () => stage.seat(FIRST).lights.map((l) => l.intensity), before = powers();
  all.update({ dt: 1, time: 1 }); // Hier wurde gemischt, der nächste Takt kommt erst in 1/30 s.
  stage.catchUp(state);
  all.update({ dt: 0.001, time: 1 });
  assert.deepEqual(powers(), before, "ohne Meldung wartet der Takt");
  events.emit("caughtUp", {});
  all.update({ dt: 0.001, time: 1 });
  const after = powers();
  assert.notDeepEqual(after, before);
  all.update({ dt: 1, time: 2 });
  assert.deepEqual(powers(), after, "danach kommt nichts mehr nach");
  stage.catchUp({ ...state, flags: new Set() });
  all.update({ dt: 0.001, time: 2 });
  assert.deepEqual(powers(), after, "ab dann gilt wieder der Takt");
});
