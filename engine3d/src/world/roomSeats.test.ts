import { createFakeGpu, type FakeGpu } from "../../tools/lib/fakeGpu.ts";
import { noCanvas } from "./noCanvas.ts";
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { BoxGeometry, BufferAttribute, Group, Mesh, MeshStandardMaterial, type Object3D } from "three/webgpu";
import { dropRenderLists } from "../render/dropLists.ts";
import { settleShaders } from "../render/sameShaders.ts";
import { copyAsset, indexNodes, type LoadedAsset } from "./assets.ts";
import { createStage } from "./stage.ts";
import { content, worlds } from "./testWorld.ts";

const FIRST = "foyer", ROOM = "werkstatt", NEXT = "galerie", DOOR = Object.values(worlds.get(ROOM)!.doors)[0]!.asset;
const own = (room: string) => worlds.get(room)!.assets.find((a) => ![...worlds.values()].some((w) => w.id !== room && w.assets.some((b) => b.id === a.id)))!.id;

/** Asset wie aus einer GLB: Platzhalter statt Materialien */
function asset(...names: string[]): LoadedAsset {
  const root = new Group();
  for (const name of names) {
    const geometry = new BoxGeometry(), mesh = new Mesh(geometry, new MeshStandardMaterial({ name: `mat:${name}` }));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(geometry.attributes.position!.count * 3).fill(1), 3));
    mesh.frustumCulled = false; mesh.name = name;
    root.add(mesh);
  }
  return { root, node: indexNodes(root), clips: [] };
}
const PRISTINE = { shell: asset("holz-dunkel", "eisen-matt"), piece: asset("nietenstahl-wand", "holz-dunkel") };
const assetsOf = (room: string) => new Map([[`${room}-huelle`, copyAsset(PRISTINE.shell)], [own(room), copyAsset(PRISTINE.piece)]]);

function setup(gpu: FakeGpu) {
  settleShaders(gpu.renderer);
  const stage = createStage({ scene: gpu.scene, content, worlds, assets: assetsOf(FIRST), rooms: [FIRST], bakedRoom: () => true, onHit() {} });
  stage.show([FIRST]);
  const come = async (room: string) => { stage.add(room, assetsOf(room)); stage.show([FIRST, room], { all: true }); await gpu.compile(); gpu.draw(); gpu.draw(); };
  const go = (room: string) => { stage.show([FIRST]); stage.remove(room); dropRenderLists(gpu.renderer); gpu.draw(); };
  return { stage, come, go };
}
const quiet = (t: TestContext) => { noCanvas(t); t.mock.method(console, "error", () => {}); };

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

test("FA-E-31: Ein freigegebener Raum verschwindet aus dem Speicher", async (t) => {
  quiet(t);
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void, gpu = await createFakeGpu(), { stage, come, go } = setup(gpu);
  await come(ROOM);
  const seen = new WeakRef<Object3D>(stage.room(ROOM).group);
  go(ROOM);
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
