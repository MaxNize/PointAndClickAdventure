// Beim Lauschen verscheucht (K2-R02): Die Szene wechselt in denselben Raum, während Streifen auf dem Blatt liegen oder in der Hand sind. Danach
// ist vom Heftblatt nichts mehr zu sehen, und beim nächsten Mal liegen alle Streifen wieder, wo sie anfingen.
import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, PerspectiveCamera, WebGPUCoordinateSystem, type Color, type SpotLight } from "three/webgpu";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { SolveBoard } from "@engine/core/schema/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createTable } from "../features/director/boards/table.ts";
import { createDesk } from "../features/director/desk.ts";
import type { WorldContext } from "./context.ts";
import { loadGame } from "./loadGame.ts";
import { createRoomFrame } from "./roomFrame.ts";
import type { StageRoom } from "./stage.ts";
import { standardView } from "./standardView.ts";
import { standardGoal } from "./viewCamera.ts";

const { content, worlds } = loadGame(GAMES.kapitel2), ROOM = "krankenfluegel", BOARD = "r02-lauschen", STEP = 1 / 30;
const world = worlds.get(ROOM)!, look = world.boards[BOARD]!, def = content.boards.get(BOARD)!.def as SolveBoard, IDS = Object.keys(def.pieces);

function setup() {
  const root = new Group(), nodes = new Map<string, Object3D>();
  for (const name of [look.mat.node, ...Object.values(look.pieces).map(({ node }) => node)]) { const mesh = Object.assign(new Mesh(new BoxGeometry(0.02, 0.001, 0.02), new MeshStandardMaterial({ name: "mat:papier" })), { name }); root.add(mesh); nodes.set(name, mesh); }
  const runtime = createRuntime(content, { room: ROOM, spawn: "start" }), { state } = runtime, frame = createRoomFrame(world.frame), group = new Group();
  const known: Record<string, unknown> = { domElement: {}, coordinateSystem: WebGPUCoordinateSystem, xr: {}, hasInitialized: () => true, getClearColor: (c: Color) => c };
  const renderer = new Proxy(known, { get: (o, key: string) => (key in o ? o[key] : () => null) }), lamps = new Group(), hands: boolean[] = [];
  const room = { id: ROOM, world, frame, group, node: () => undefined } as unknown as StageRoom, desk = createDesk(() => standardGoal(frame, standardView(world), [900, 490]));
  const table = createTable({ ctx: { renderer, camera: new PerspectiveCamera(), host: { runtime }, stage: { lamps } } as unknown as WorldContext, desk, room, def, look, root, hands: (on) => hands.push(on) });
  let held: string | undefined;
  const run = (sec: number) => { for (let s = 0; s < sec; s += STEP) { runtime.tick(STEP * 1000); if (!hands.at(-1)) held = undefined; table.update(STEP, { ...(held && { held }), at: [0.06, 0.01], direct: true }); } };
  /** Sätze wegklicken, bis `done` gilt */
  const until = (done: () => boolean) => { for (let i = 0; i < 40 && !done(); i++) { runtime.dispatch({ type: "advance" }); run(0.2); } assert.ok(done(), "Die Szene kommt nicht weiter"); };
  return {
    runtime, state, table, run, until, take: (id: string) => { held = id; },
    /** Wie in room.json: Wer gelauscht hat, hört danach auf. */
    open() { void runtime.runEffects([{ type: "setFlag", flag: "k2.r02.lauscht" }, { type: "openBoard", board: BOARD }, { type: "clearFlag", flag: "k2.r02.lauscht" }]); run(0.5); },
    fail() { for (const [i, id] of IDS.entries()) runtime.dispatch({ type: "place", piece: id, place: def.places[(i + 1) % 4]!.id }); assert.ok(runtime.dispatch({ type: "confirmBoard" }).ok); run(0.2); },
    seen: () => (group.children[0]!.visible ? [...nodes].filter(([, o]) => o.visible).map(([name]) => name) : []),
    lamp: () => (lamps.children[0]!.children[0] as SpotLight).intensity,
    where: () => IDS.map((id) => { const { x, y, z } = nodes.get(look.pieces[id]!.node)!.position; return [x, y, z].map((v) => Math.round(v * 1e4) / 1e4); }),
  };
}

for (const inHand of [false, true]) test(`FA-E-62: Nach dem dritten Fehler ist vom Heftblatt nichts mehr zu sehen, ${inHand ? "auch mit einem Streifen in der Hand" : "und beim nächsten Mal liegt alles wie am Anfang"}`, () => {
  const s = setup(); s.run(0.1); assert.deepEqual([s.seen(), s.lamp()], [[], 0], "Vorher liegt da nichts");
  s.open(); const start = s.where();
  assert.deepEqual([s.seen().length, s.lamp() > 0], [IDS.length + 1, true]);
  for (let i = 0; i < 3; i++) {
    s.until(() => !s.state.speech);
    if (i === 2 && inHand) { s.take(IDS[0]!); s.run(0.5); assert.ok(s.where()[0]![1]! > start[0]![1]! + 0.01, "in der Hand"); }
    s.fail();
  }
  assert.equal(s.state.board, undefined, "Der dritte Fehler schließt das Brett");
  // Erst nach der ganzen Szene, vorher kann niemand wieder lauschen: Sie blendet nach dem Platzwechsel noch auf.
  s.until(() => !s.state.cutscenes.length && !s.state.speech && !s.state.flags.has("k2.r02.lauscht"));
  s.table.reset(); s.run(0.2); // So meldet der Raumwechsel sich bei allen Tischen.
  assert.deepEqual([s.seen(), s.lamp(), [...s.state.flags].filter((f) => f.startsWith(`board.${BOARD}.at.`))], [[], 0, []]);
  s.open(); s.run(1); assert.deepEqual([s.seen().length, s.where()], [IDS.length + 1, start]);
});
