import { createFakeGpu, type FakeGpu } from "../../tools/lib/fakeGpu.ts";
import { noCanvas } from "./noCanvas.ts";
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { BoxGeometry, BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial, type Object3D } from "three/webgpu";
import { settleShaders } from "../render/sameShaders.ts";
import { copyAsset, indexNodes, type LoadedAsset } from "./assets.ts";
import { createRoomExit } from "./roomExit.ts";
import type { Seat } from "./seats.ts";
import { createStage } from "./stage.ts";
import { content, worlds } from "./testWorld.ts";

const FIRST = "foyer", ROOM = "werkstatt", NEXT = "galerie", DOOR = Object.values(worlds.get(ROOM)!.doors)[0]!.asset;

/** Asset wie aus einer GLB: Platzhalter statt Materialien */
function asset(...names: string[]): LoadedAsset {
  const root = new Group();
  for (const name of names) {
    const geometry = new BoxGeometry(), mesh = new Mesh(geometry, new MeshStandardMaterial({ name: `mat:${name}` }));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(geometry.attributes.position!.count * 3).fill(1), 3));
    mesh.frustumCulled = false; mesh.name = name;
    root.add(mesh);
  }
  // Kettenglieder, Räder: ein Netz an vielen Stellen, mit eigenen Puffern für die Lagen
  if (names.length > 2) root.add(Object.assign(new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial({ name: `mat:${names[2]}` }), 3), { frustumCulled: false }));
  return { root, node: indexNodes(root), clips: [] };
}
const PRISTINE = { shell: asset("holz-dunkel", "eisen-matt", "messing"), piece: asset("nietenstahl-wand", "holz-dunkel") };
/** Alles gebaut, kein Graukasten: Dessen Leuchtflächen und Schrift gehören dem Raum, nicht dem Platz, und entstünden jedes Mal neu. */
const assetsOf = (room: string) => new Map([[`${room}-huelle`, copyAsset(PRISTINE.shell)], ...worlds.get(room)!.assets.map(({ id }) => [id, copyAsset(PRISTINE.piece)] as [string, LoadedAsset])]);

function setup(gpu: FakeGpu) {
  settleShaders(gpu.renderer);
  const stage = createStage({ scene: gpu.scene, content, worlds, assets: assetsOf(FIRST), rooms: [FIRST], bakedRoom: () => true, onHit() {} });
  stage.show([FIRST]);
  const come = async (room: string) => { stage.add(room, assetsOf(room)); stage.show([FIRST, room], { all: true }); await gpu.compile(); gpu.draw(); gpu.draw(); };
  const exit = createRoomExit(stage, gpu.renderer), go = (room: string) => { stage.show([FIRST]); exit.leave(room); gpu.draw(); };
  return { stage, come, go, keeper: exit.keeper };
}
const quiet = (t: TestContext) => { noCanvas(t); return t.mock.method(console, "error", () => {}).mock; };

test("FA-E-31: Ein Raum kommt, geht und kommt wieder: Nichts bleibt liegen, der Platz ist derselbe", async (t) => {
  quiet(t);
  const gpu = await createFakeGpu(), { stage, come, go } = setup(gpu);
  await gpu.compile(); gpu.draw();
  await come(ROOM); go(ROOM);
  const empty = { ...gpu.live }, seats = stage.seats.count;
  await come(ROOM);
  assert.ok(gpu.live.buffers > empty.buffers);
  go(ROOM);
  await come(NEXT); go(NEXT);
  assert.deepEqual([{ ...gpu.live }, stage.seats.count], [empty, seats]);
  assert.throws(() => stage.room(ROOM), /stage\.room-missing/);
  assert.equal(stage.plan(ROOM).world.id, ROOM);
  assert.throws(() => stage.remove(FIRST), /stage\.room-in-use/);
  assert.throws(() => stage.add(FIRST, new Map()), /stage\.room-twice/);
});

const NOTHING = { pipelines: 0, modules: 0, nodes: 0 };
test("FA-E-31: Kommt ein Raum wieder oder ein anderer auf seinen Platz, baut das keine Programme und keine Shader", async (t) => {
  quiet(t);
  const gpu = await createFakeGpu(), { come, go, keeper } = setup(gpu);
  await gpu.compile(); gpu.draw();
  const first = await gpu.count(() => come(ROOM));
  assert.ok(first.nodes > 0, "ein neuer Platz baut seine Shader auf");
  go(ROOM);
  const held = [keeper.count, keeper.builds];
  assert.ok(held.every((n) => n > 0));
  for (const room of [ROOM, NEXT, ROOM]) { assert.deepEqual(await gpu.count(() => come(room)), NOTHING, room); go(room); }
  assert.deepEqual([keeper.count, keeper.builds], held, "der Halter wächst nicht mit jedem Raum");
});

test("FA-E-31: Ein freigegebener Raum verschwindet aus dem Speicher", async (t) => {
  const errors = quiet(t);
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void, gpu = await createFakeGpu(), { stage, come, go } = setup(gpu);
  await come(ROOM);
  const seen = new WeakRef<Object3D>(stage.room(ROOM).group);
  go(ROOM);
  errors.resetCalls(); // Zu jeder Meldung merkt sich Node den Aufrufstapel, und der hält den Raum.
  for (let i = 0; i < 5 && seen.deref(); i++) { await new Promise((next) => setTimeout(next, 10)); collect(); }
  assert.ok(!seen.deref(), "Jemand hält den Raum fest");
});

test("FA-E-31: Eine Tür bleibt stehen, bis der zweite ihrer Räume geht", (t) => {
  quiet(t);
  const stage = createStage({ scene: new Group() as never, content, worlds, assets: new Map(), rooms: [NEXT, FIRST, ROOM], onHit() {} }), door = stage.room(ROOM).asset(DOOR)!;
  const other = [...worlds.values()].find((w) => w.id !== ROOM && w.assets.some((a) => a.id === DOOR))!.id, bystander = [NEXT, FIRST].find((id) => id !== other)!;
  stage.setActive(bystander); stage.show([]);
  stage.remove(ROOM);
  assert.ok(door.root.parent);
  assert.equal(stage.add(ROOM, new Map()).asset(DOOR), door, "dieselbe Tür");
  stage.remove(ROOM); stage.remove(other);
  assert.equal(door.root.parent, null);
  assert.notEqual(stage.add(ROOM, new Map()).asset(DOOR), door);
});

test("FA-E-31: Freigeben löscht keine Geometrie, die eine andere Kopie noch braucht", async (t) => {
  quiet(t);
  const { freeTree, holdGeometry } = await import("./freeRoom.ts"), source = asset("holz-dunkel"), [one, two] = [copyAsset(source), copyAsset(source)], held = [one, two].map((a) => holdGeometry(a.root));
  let freed = 0;
  held[0]![0]!.addEventListener("dispose", () => { freed++; });
  freeTree(one.root, held[0]);
  assert.equal(freed, 0);
  freeTree(two.root, held[1]);
  assert.equal(freed, 1);
});

test("FA-E-31: Geometrien gehen vor ihren Netzen, sonst blieben die Lagen vervielfachter Netze auf der Grafikkarte", async () => {
  const { freeTree } = await import("./freeRoom.ts"), root = new Group(), many = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 3), order: string[] = [];
  root.add(many);
  many.geometry.addEventListener("dispose", () => { order.push("Geometrie"); });
  many.addEventListener("dispose", () => { order.push("Netz"); });
  freeTree(root);
  assert.deepEqual(order, ["Geometrie", "Netz"]);
});

/** Wirft beim Aufruf Nummer `last` von `prepare`, also mitten im Aufbau */
const failing = (t: TestContext, seat: Seat, last: number) => { let calls = 0; const real = seat.prepare; return t.mock.method(seat, "prepare", (o: Object3D) => { if (++calls === last) throw new Error("kaputt"); real(o); }).mock; };
for (const at of ["Raum", "Tür"]) test(`FA-E-31: Scheitert der Aufbau (${at}), sind Platz, Türen und Geometrien wieder frei, und der nächste Versuch gelingt`, (t) => {
  quiet(t);
  const scene = new Group(), stage = createStage({ scene: scene as never, content, worlds, assets: assetsOf(NEXT), rooms: [NEXT], onHit() {} }), spare = stage.seats.spare("free"), seat = at === "Tür" ? stage.seat("doors") : spare;
  const drawn = () => { let n = 0; scene.traverse(() => { n++; }); return n; }, before = [drawn(), stage.seats.count, stage.rooms.size], assets = assetsOf(ROOM), freed = new Set<string>();
  const own = worlds.get(ROOM)!.assets.filter(({ id }) => [...worlds.values()].filter((w) => w.assets.some((a) => a.id === id)).length === 1);
  // Ein eigenes Stück und die Tür: Beide müssen ihre Geometrien melden, die Tür nur, wenn ihre Zählung wieder auf null steht.
  for (const id of [own[0]!.id, DOOR]) { const root = assets.get(id)!.root, fresh = asset("holz-dunkel"); root.clear(); root.add(...fresh.root.children); (root.children[0] as Mesh).geometry.addEventListener("dispose", () => { freed.add(id); }); }
  const mock = failing(t, seat, at === "Tür" ? 1 : own.length);
  assert.throws(() => stage.add(ROOM, assets), /kaputt/);
  mock.restore();
  assert.deepEqual([drawn(), stage.seats.count, stage.rooms.size, stage.seats.of(ROOM)], [...before, undefined]);
  assert.ok(freed.has(DOOR), "die Geometrie der Tür");
  if (at === "Raum") assert.ok(freed.has(own[0]!.id), "die Geometrie des Raums");
  assert.equal(stage.add(ROOM, assetsOf(ROOM)).id, ROOM);
  stage.remove(ROOM);
  assert.deepEqual([drawn(), stage.seats.count], before.slice(0, 2));
});
