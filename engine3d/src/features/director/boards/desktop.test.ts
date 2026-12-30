// Tische, Hand und Knöpfe zusammen (FA-E-62) ohne Browser: mit der echten Laufzeit, das Fenster und die Grafikkarte sind nachgestellt.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3, WebGPUCoordinateSystem, type BufferGeometry, type Color, type SpotLight } from "three/webgpu";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { PlanBoard, SolveBoard } from "@engine/core/schema/index.ts";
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

const { content, worlds } = loadGame(GAMES.kapitel1!), ROOM = "professorenzimmer", FIRST = "schluessel", SECOND = "zweites", MAP = "karte", KEY = "abgebrochener-schluessel", SIZE = 1000, STEP = 1 / 30;
const world = worlds.get(ROOM)!, frame = createRoomFrame(world.frame), def = content.boards.get(FIRST)!.def as SolveBoard, look = world.boards[FIRST]!, IDS = Object.keys(def.pieces);
/** Ein anderes Brett mit einem eigenen Stück, im selben Raum. Hier dreht sich nichts. */
const other = { def: { ...def, turns: 1, id: SECOND, pieces: { ding: { text: "Ding" } }, places: [{ id: "p1" }], solution: { p1: { piece: "ding" } } }, look: { ...look, pieces: { ding: look.pieces[IDS[0]!]! }, glue: undefined, position: [0, 0.8, 0] as [number, number, number] } };
/** Eine Karte (FA-E-74): Zofe passt auf p1, Amme auf p2, der Koch steht erst mit `k1.koch` zur Wahl. */
const map: { def: PlanBoard; look: typeof look } = {
  def: {
    schemaVersion: 1, id: MAP, rule: "plan", pieces: { zofe: { text: "Zofe", refused: "Dort nicht." }, koch: { text: "Koch", if: { flag: "k1.koch" }, refused: "Nein." }, amme: { text: "Amme", refused: "Nie." } },
    places: [{ id: "p1", accepts: ["zofe", "koch"] }, { id: "p2", accepts: ["amme"] }], taken: { p1: [{ type: "setFlag", flag: "k1.kurz" }], p2: [] }, empty: { p1: [], p2: [{ type: "setFlag", flag: "k1.umweg" }] },
  },
  look: { ...look, when: { not: { flag: "k1.umweg" } }, pieces: Object.fromEntries(["zofe", "koch", "amme"].map((id, i) => [id, look.pieces[IDS[i]!]!])), glue: undefined, position: [0, 0.8, 0] },
};

class FakeNode extends EventTarget {
  className = ""; textContent = ""; hidden = false; disabled = false; isConnected = true; dataset = {}; style = { cursor: "" }; children: FakeNode[] = [];
  classList = { toggle() {}, remove() {} };
  setAttribute() {} blur() {} focus() {} remove() {} after() {}
  append(...all: FakeNode[]) { this.children.push(...all); }
  contains(o: unknown): boolean { return o === this || this.children.some((c) => c.contains(o)); }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return { left: 0, top: 0, width: SIZE, height: SIZE }; }
}
const rootOf = ({ pieces, mat, glue, material }: Pick<typeof look, "pieces" | "mat" | "glue" | "material">) => {
  const paper = material === "papier";
  const root = new Group(), add = (name: string, material: string) => root.add(Object.assign(new Mesh(new BoxGeometry(0.02, 0.01, 0.02), new MeshStandardMaterial({ name: `mat:${material}` })), { name }));
  for (const { node } of Object.values(pieces)) add(node, paper ? "papier" : "messing");
  for (const node of glue?.seams ?? []) add(node, "messing");
  add(mat.node, paper ? "papier" : "leder");
  return root;
};

/** `change`: was am ersten Brett anders aussieht */
function setup(t: TestContext, change: Partial<typeof look> = {}) {
  const first = { ...look, ...change };
  const made: FakeNode[] = [], { window, document, Node, matchMedia, location } = globalThis, win = new EventTarget();
  const createElement = () => { const e = new FakeNode(); made.push(e); return e; };
  Object.assign(globalThis, { window: win, Node: FakeNode, location: { search: "" }, matchMedia: () => ({ matches: false }), document: { createElement, querySelector: () => null, activeElement: null } });
  const runtime = createRuntime({ ...content, boards: new Map([...content.boards, [SECOND, { def: other.def, file: "" }], [MAP, { def: map.def, file: "" }]]) }, { room: ROOM, spawn: "von-lehrgang" }), { state } = runtime;
  void runtime.runEffects([...IDS.map(() => ({ type: "addItem" as const, item: KEY })), { type: "addItem", item: "bindeleim" }]);
  const canvas = new FakeNode(), known: Record<string, unknown> = { domElement: canvas, coordinateSystem: WebGPUCoordinateSystem, xr: {}, hasInitialized: () => true, getClearColor: (c: Color) => c };
  const renderer = new Proxy(known, { get: (o, key: string) => (key in o ? o[key] : () => null) }), camera = new PerspectiveCamera(40, 1, 0.1, 50);
  const roots = new Map([[FIRST, rootOf(first)], [SECOND, rootOf(other.look)], [MAP, rootOf(map.look)]]);
  const room = { id: ROOM, world: { ...world, boards: { [FIRST]: first, [SECOND]: other.look, [MAP]: map.look } }, frame, group: new Group(), boards: roots, node: () => undefined } as unknown as StageRoom;
  const lamps = new Group(), desk = createDesk(() => standardGoal(frame, standardView(world), [900, 490])), boards = createBoards({ renderer, camera, host: { runtime }, stage: { lamps } } as unknown as WorldContext, desk);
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
  /** Wo ein Stück des ersten Bretts im Fenster liegt */
  const spotOf = (id: string) => { const p = roots.get(FIRST)!.getObjectByName(look.pieces[id]!.node)!.getWorldPosition(new Vector3()).project(camera); return { clientX: ((p.x + 1) / 2) * SIZE, clientY: ((1 - p.y) / 2) * SIZE }; };
  const click = (id: string) => {
    const spot = { button: 0, ...spotOf(id) }, reached = send("pointerdown", spot); send("pointerup", spot); return reached;
  };
  const open = (board = FIRST) => { void runtime.runEffects([{ type: "openBoard", board }]); run(0.3); };
  /** Alles liegt, wenn auch verdreht: Der Leim läuft. */
  const glue = () => { for (const [place, { piece }] of Object.entries(def.solution)) runtime.dispatch({ type: "place", piece, place }); run(0.5); made.find((e) => e.textContent === def.confirm)!.dispatchEvent(new Event("click")); run(0.3); };
  const button = (text: string) => made.find((e) => e.textContent === text)!;
  t.after(() => { boards.dispose(); Object.assign(globalThis, { window, document, Node, matchMedia, location }); });
  return { button, said: () => element("room-board__said").textContent, help: () => element("room-board__help").textContent, state, runtime, boards, desk, part, roots, run, open, glue, click, send, spotOf, lamps, told: () => element("room-board__told").textContent, dusk: () => !element("room-board-dusk").hidden, buttons: () => !element("room-board").hidden };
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
  assert.deepEqual([s.buttons(), s.told(), s.help().includes("Drehen")], [true, "", false]);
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

test("FA-E-74: Karte im Raum: Losgehen geht auch leer, wer nicht passt, sagt seinen Satz, wer nicht zur Wahl steht, liegt nicht da", (t) => {
  const s = setup(t), keys = (...all: string[]) => { for (const key of all) s.send("keydown", { key }); s.run(STEP); };
  const height = (id: string) => s.roots.get(MAP)!.getObjectByName(map.look.pieces[id]!.node)!.position.y;
  /** Nimmt das gewählte Stück, führt es von seiner Seite über die Plätze auf den obersten und legt es ab. */
  const toTop = (id: string) => keys("Enter", map.look.pieces[id]!.at[0] < 0 ? "ArrowRight" : "ArrowLeft", ...Array<string>(5).fill("ArrowDown"), ...Array<string>(5).fill("ArrowUp"), "Enter");
  s.open(MAP);
  assert.deepEqual([s.button("Losgehen").disabled, s.help().includes("Drehen"), height("zofe") > 0, height("koch") < 0], [false, false, true, true]);
  // Nach dem Namen: zuerst die Amme. Sie passt nur auf den zweiten Platz.
  keys("Tab"); assert.match(s.told(), /^Amme/);
  toTop("amme");
  assert.deepEqual([s.said(), s.told()], ["Amme: „Nie.“", "Amme, liegt lose"]);
  keys("Enter"); assert.equal(s.said(), "", "Mit dem Stück in der Hand ist der Satz weg");
  keys("Escape", "Tab", "Tab"); assert.match(s.told(), /^Zofe/);
  toTop("zofe");
  assert.deepEqual([s.said(), s.told()], ["", "Zofe, Platz 1"]);
  s.button("Losgehen").dispatchEvent(new Event("click")); s.run(0.3);
  assert.deepEqual([s.state.board, s.state.flags.has("k1.kurz"), s.state.flags.has("k1.umweg"), s.buttons(), height("zofe") < 0], [undefined, true, true, false, true]);
});

test("FA-E-62: Schlüsselbrett: Ein gezogenes Stück folgt der Maus an dieselben Orte wie abgenommen", (t) => {
  const s = setup(t), node = (id: string) => s.roots.get(FIRST)!.getObjectByName(look.pieces[id]!.node)!, seen: number[][] = [];
  const where = () => { const p = node(IDS[0]!).getWorldPosition(new Vector3()); seen.push([p.x, p.y, p.z].map((v) => Math.round(v * 1e4) / 10)); };
  s.run(STEP); where(); // Noch nicht geöffnet: unter der Platte
  s.open(); s.run(1); where();
  s.send("pointerdown", { button: 0, ...s.spotOf(IDS[0]!) }); s.send("pointermove", { clientX: 600, clientY: 420 }); s.run(1); where();
  s.send("pointerup", { button: 0 }); s.run(1); where();
  assert.deepEqual(seen, [[4665, 719.4, 3195], [4665, 813.6, 3195], [4608.1, 831.6, 3226.7], [4635, 813.6, 3226.7]]);
});

test("FA-E-62: Eine Unterlage mit Bedingung liegt nur dann da, mit Lampen und Stücken, am offenen Brett immer", (t) => {
  const s = setup(t, { material: "papier", glue: undefined, when: { flag: "k1.blatt" }, mat: { ...look.mat, when: { flag: "k1.blatt" }, carries: undefined } }), mat = s.roots.get(FIRST)!, light = () => (s.lamps.children[0]!.children[0] as SpotLight).intensity;
  const piece = mat.getObjectByName(look.pieces[IDS[0]!]!.node)!;
  assert.equal(mat.parent!.visible, false, "Schon vor dem ersten Bild");
  s.run(STEP); assert.deepEqual([mat.parent!.visible, light()], [false, 0]);
  s.runtime.setFlag("k1.blatt"); s.run(STEP); assert.deepEqual([mat.parent!.visible, light() > 0, piece.visible], [true, true, false], "Ohne Stücke, solange niemand es geöffnet hat");
  void s.runtime.runEffects([{ type: "clearFlag", flag: "k1.blatt" }]); s.open(); assert.deepEqual([mat.parent!.visible, piece.visible], [true, true], "offen");
  s.runtime.dispatch({ type: "closeBoard" }); s.run(STEP * 2); assert.equal(mat.parent!.visible, false);
});

for (const tilt of [0, 35]) test(`FA-E-62: Wechselt der Raum, während man zieht, bleibt kein Stück in der Luft, auch nicht über einer Unterlage mit ${tilt} Grad`, (t) => {
  const s = setup(t, tilt ? { tilt, mat: { ...look.mat, carries: undefined } } : {}), node = s.roots.get(FIRST)!.getObjectByName(look.pieces[IDS[0]!]!.node)!; s.open(); s.run(1);
  const rest = node.position.clone(), back = s.roots.get(FIRST)!.localToWorld(new Vector3(0, 0, -0.1)).y - look.position[1];
  assert.ok(Math.abs(back - 0.1 * Math.sin((tilt * Math.PI) / 180)) < 1e-6, `Hinten ${back} m höher`);
  s.send("pointerdown", { button: 0, ...s.spotOf(IDS[0]!) }); s.send("pointermove", { clientX: 600, clientY: 420 }); s.run(1);
  assert.ok(node.position.distanceTo(rest) > 0.05 && node.position.y > rest.y + 0.01, "In der Hand");
  // Es steht unter der Maus. Schräg gesehen sind es ein paar Punkte, weil es höher schwebt als die Ebene, auf der man greift.
  const seen = s.spotOf(IDS[0]!); assert.ok(Math.hypot(seen.clientX - 600, seen.clientY - 420) < 16, JSON.stringify(seen));
  s.desk.reset(); s.boards.reset!(); s.run(1); // Derselbe Raum, das Brett ist noch offen
  assert.ok(node.position.distanceTo(rest) < 1e-3, "Es liegt wieder, wo es lag");
  s.runtime.dispatch({ type: "closeBoard" }); void s.runtime.runEffects(IDS.map(() => ({ type: "removeItem" as const, item: KEY })));
  s.run(STEP * 2); assert.equal(node.visible, !tilt, "Unter einem schrägen Blatt sähe man es, dort ist es unsichtbar");
});

test("FA-E-62: Auf einem Knopf beendet die Eingabe zuerst einen laufenden Satz, erst die nächste drückt ihn, gedrückt halten nie", (t) => {
  const s = setup(t); void s.runtime.runEffects([{ type: "removeItem", item: "bindeleim" }]); s.open(); s.glue(); // Ohne Leim sagt Vita einen Satz.
  Object.assign(document, { activeElement: s.button(def.confirm!) });
  /** Drückt der Browser den Knopf? Das tut er, solange niemand das Ereignis abbricht. */
  const presses = (more: object = {}) => { const e = Object.assign(new Event("keydown", { cancelable: true }), { key: "Enter", ...more }); window.dispatchEvent(e); return !e.defaultPrevented; };
  assert.ok(s.state.speech, "Kein Satz");
  assert.deepEqual([presses(), s.state.speech], [false, undefined]);
  assert.deepEqual([presses(), presses({ repeat: true }), presses({ key: " " })], [true, false, true]);
});
