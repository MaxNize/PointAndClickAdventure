// Tische, Hand und Knöpfe zusammen (FA-E-62) ohne Browser: mit der echten Laufzeit, das Fenster und die Grafikkarte sind nachgestellt.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3, WebGPUCoordinateSystem, type BufferGeometry, type Color } from "three/webgpu";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../../../tools/lib/games.mjs";
import type { WorldContext } from "../../../world/context.ts";
import { loadGame } from "../../../world/loadGame.ts";
import { createRoomFrame } from "../../../world/roomFrame.ts";
import type { StageRoom } from "../../../world/stage.ts";
import { standardView } from "../../../world/standardView.ts";
import { standardGoal } from "../../../world/viewCamera.ts";
import { createDesk } from "../desk.ts";
import { createBoards } from "./index.ts";
import { TIMES } from "./times.ts";

const { content, worlds } = loadGame(GAMES.kapitel1!), ROOM = "professorenzimmer", FIRST = "schluessel", SECOND = "zweites", KEY = "abgebrochener-schluessel", SIZE = 1000, STEP = 1 / 30;
const world = worlds.get(ROOM)!, frame = createRoomFrame(world.frame), { def } = content.boards.get(FIRST)!, look = world.boards[FIRST]!, IDS = Object.keys(def.pieces);
/** Ein anderes Brett mit einem eigenen Stück, im selben Raum */
const other = { def: { ...def, id: SECOND, pieces: { ding: { text: "Ding" } }, places: [{ id: "p1" }], solution: { p1: { piece: "ding" } } }, look: { ...look, pieces: { ding: look.pieces[IDS[0]!]! }, glue: undefined, position: [0, 0.8, 0] as [number, number, number] } };

class FakeNode extends EventTarget {
  className = ""; textContent = ""; hidden = false; disabled = false; isConnected = true; dataset = {}; style = { cursor: "" }; children: FakeNode[] = [];
  classList = { toggle() {}, remove() {} };
  setAttribute() {} blur() {} focus() {} remove() {} after() {}
  append(...all: FakeNode[]) { this.children.push(...all); }
  contains(o: unknown): boolean { return o === this || this.children.some((c) => c.contains(o)); }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return { left: 0, top: 0, width: SIZE, height: SIZE }; }
}
const rootOf = ({ pieces, mat, glue }: Pick<typeof look, "pieces" | "mat" | "glue">) => {
  const root = new Group(), add = (name: string, material: string) => root.add(Object.assign(new Mesh(new BoxGeometry(0.02, 0.01, 0.02), new MeshStandardMaterial({ name: `mat:${material}` })), { name }));
  for (const { node } of Object.values(pieces)) add(node, "messing");
  for (const node of glue?.seams ?? []) add(node, "messing");
  add(mat.node, "leder");
  return root;
};

function setup(t: TestContext) {
  const made: FakeNode[] = [], { window, document, Node, matchMedia, location } = globalThis, win = new EventTarget();
  const createElement = () => { const e = new FakeNode(); made.push(e); return e; };
  Object.assign(globalThis, { window: win, Node: FakeNode, location: { search: "" }, matchMedia: () => ({ matches: false }), document: { createElement, querySelector: () => null, activeElement: null } });
  const runtime = createRuntime({ ...content, boards: new Map([...content.boards, [SECOND, { def: other.def, file: "" }]]) }, { room: ROOM, spawn: "von-lehrgang" }), { state } = runtime;
  void runtime.runEffects([...IDS.map(() => ({ type: "addItem" as const, item: KEY })), { type: "addItem", item: "bindeleim" }]);
  const canvas = new FakeNode(), known: Record<string, unknown> = { domElement: canvas, coordinateSystem: WebGPUCoordinateSystem, xr: {}, hasInitialized: () => true, getClearColor: (c: Color) => c };
  const renderer = new Proxy(known, { get: (o, key: string) => (key in o ? o[key] : () => null) }), camera = new PerspectiveCamera(40, 1, 0.1, 50);
  const roots = new Map([[FIRST, rootOf(look)], [SECOND, rootOf(other.look)]]);
  const room = { id: ROOM, world: { ...world, boards: { [FIRST]: look, [SECOND]: other.look } }, frame, group: new Group(), boards: roots, node: () => undefined } as unknown as StageRoom;
  const desk = createDesk(() => standardGoal(frame, standardView(world), [900, 490])), boards = createBoards({ renderer, camera, host: { runtime }, stage: { lamps: new Group() } } as unknown as WorldContext, desk);
  const part = boards.room!(room)! as { dispose(): void };
  // Von oben auf das erste Brett
  const at = new Vector3(...look.position); camera.position.copy(at).setY(at.y + 1); camera.up.set(0, 0, -1); camera.lookAt(at); camera.updateMatrixWorld();
  const run = (sec: number) => { for (let s = 0; s < sec; s += STEP) { runtime.tick(STEP * 1000); boards.update(STEP); desk.update(STEP); } };
  const element = (name: string) => made.find((e) => e.className === name)!;
  /** Meldet, ob das Ereignis beim Raum ankam. */
  const send = (type: string, more: object = {}) => {
    let reached = false;
    const e = Object.assign(new Event(type, { cancelable: true }), more), heard = () => { reached = true; };
    Object.defineProperty(e, "target", { value: canvas });
    win.addEventListener(type, heard); win.dispatchEvent(e); win.removeEventListener(type, heard);
    return reached;
  };
  const click = (id: string) => {
    const p = roots.get(FIRST)!.getObjectByName(look.pieces[id]!.node)!.getWorldPosition(new Vector3()).project(camera), spot = { button: 0, clientX: ((p.x + 1) / 2) * SIZE, clientY: ((1 - p.y) / 2) * SIZE };
    const reached = send("pointerdown", spot); send("pointerup", spot); return reached;
  };
  const open = (board = FIRST) => { void runtime.runEffects([{ type: "openBoard", board }]); run(0.3); };
  /** Alles liegt, wenn auch verdreht: Der Leim läuft. */
  const glue = () => { for (const [place, { piece }] of Object.entries(def.solution)) runtime.dispatch({ type: "place", piece, place }); run(0.5); made.find((e) => e.textContent === def.confirm)!.dispatchEvent(new Event("click")); run(0.3); };
  t.after(() => { boards.dispose(); Object.assign(globalThis, { window, document, Node, matchMedia, location }); });
  return { state, runtime, boards, desk, part, roots, run, open, glue, click, send, told: () => element("room-board__told").textContent, dusk: () => !element("room-board-dusk").hidden, buttons: () => !element("room-board").hidden };
}

test("FA-E-62: Solange der Leim läuft, greift die Hand nichts, und ein anderes Brett beginnt mit leerer Hand", (t) => {
  const s = setup(t); s.open(); s.click(IDS[0]!); s.run(STEP);
  assert.match(s.told(), /in der Hand/);
  s.click(IDS[0]!); s.glue();
  assert.deepEqual([s.dusk(), s.buttons()], [true, false], "Der Leim läuft");
  assert.equal(s.click(IDS[1]!), false, "Der Raum bekommt den Klick nicht");
  s.send("keydown", { key: "Tab" }); s.send("pointermove", { clientX: SIZE / 2, clientY: SIZE / 2 }); s.run(STEP);
  assert.equal(s.told(), "");
  s.run(TIMES.end + 8); assert.equal(s.dusk(), false);
  void s.runtime.runEffects([{ type: "addItem", item: KEY }]); s.open(SECOND);
  assert.deepEqual([s.buttons(), s.told()], [true, ""]);
});

test("FA-E-62: Wechselt der Raum, während der Leim läuft oder das Brett gerade zugeht, ist gleich alles frei", async (t) => {
  for (const leave of ["leim", "zu"]) await t.test(leave, (t) => {
    const s = setup(t); s.open();
    if (leave === "leim") s.glue(); else s.runtime.dispatch({ type: "closeBoard" });
    assert.ok(s.dusk(), leave);
    s.desk.reset(); s.boards.reset!(); // Während der Fahrt läuft kein `update`.
    assert.deepEqual([s.dusk(), s.buttons(), s.send("pointerdown", { button: 0, clientX: 0, clientY: 0 })], [false, false, true], leave);
  });
});

test("FA-E-62: Geht der Raum, gibt der Tisch seine Geometrie her, außer sie steht noch in einem anderen", async (t) => {
  const { holdGeometry } = await import("../../../world/freeRoom.ts"), s = setup(t), freed = new Set<BufferGeometry>(), all = holdGeometry(s.roots.get(SECOND)!);
  const mine: BufferGeometry[] = []; s.roots.get(FIRST)!.traverse((o) => { if ((o as Mesh).isMesh) mine.push((o as Mesh).geometry); });
  for (const g of [...mine, ...all]) g.addEventListener("dispose", () => freed.add(g));
  s.part.dispose();
  assert.deepEqual([mine.length, mine.filter((g) => freed.has(g)).length, all.filter((g) => freed.has(g)).length], [IDS.length + 5, IDS.length + 5, 0]);
});
