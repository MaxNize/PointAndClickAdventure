// Der alte Schlüssel am Werktisch (FA-E-62), ohne Browser: mit dem echten Brett, dem echten Raum und der echten Laufzeit.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { memorySaveStore, type SaveStore } from "@engine/core/save/saveStore.ts";
import type { SolveBoard } from "@engine/core/schema/index.ts";
import { laidOf } from "@engine/core/state/boards.ts";
import { BLOBS, longOf, MAT, PITCH, type PieceId } from "../../assets-src/schluessel-stuecke/measures.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createFlow } from "../features/director/boards/flow.ts";
import { createLayout } from "../features/director/boards/layout.ts";
import { PUSH_SEC, pushIn, seenAt, wayHome } from "../features/director/boards/ride.ts";
import { TIMES } from "../features/director/boards/times.ts";
import { alike } from "../features/director/scenes/back.ts";
import { calmOf, isCalm } from "../features/director/scenes/calm.ts";
import { poseOf } from "../features/director/scenes/glide.ts";
import { viewIn } from "../features/director/scenes/sceneRide.ts";
import { loadGame } from "../world/loadGame.ts";
import { createRoomFrame } from "../world/roomFrame.ts";
import type { StageRoom } from "../world/stage.ts";
import { standardView } from "../world/standardView.ts";
import { standardGoal } from "../world/viewCamera.ts";

const { content, worlds } = loadGame(GAMES.kapitel1!), ROOM = "professorenzimmer", BOARD = "schluessel", STEP = 1 / 30;
const def = content.boards.get(BOARD)!.def as SolveBoard, look = worlds.get(ROOM)!.boards[BOARD]!, IDS = Object.keys(def.pieces), KEY = "abgebrochener-schluessel";
/** So gehören die Stücke auf die Plätze, nicht wie sie in der Datei stehen */
const ORDER = def.places.map(({ id }) => def.solution[id]!.piece);
const FOUND = ["gehoert", "begonnen", "stueck-regal", "stueck-sessel", "stueck-globus", "stueck-kiste", "stueck-teppich"].map((f) => `k1.r01.${f}`);
const table = content.rooms.get(ROOM)!.def.hotspots!["hotspot-werktisch"]!;

/** Professorenzimmer mit allen fünf Stücken und nachgestelltem Tisch. `saved`: Speicher mit einem Spielstand */
function scene({ glue = true, flags = [] as string[], saved = undefined as SaveStore | undefined } = {}) {
  const store = saved ?? memorySaveStore(), runtime = createRuntime(content, { room: ROOM, spawn: "von-lehrgang" }, [], store), { state } = runtime, seen = { near: 0, home: 0, table: false }, said: string[] = [];
  runtime.events.on("say", ({ text }) => said.push(text));
  if (saved) assert.deepEqual(runtime.dispatch({ type: "load" }), { ok: true });
  else {
    for (const f of [...FOUND, ...flags]) runtime.setFlag(f);
    void runtime.runEffects([...IDS.map(() => ({ type: "addItem" as const, item: KEY })), ...(glue ? [{ type: "addItem" as const, item: "bindeleim" }] : [])]);
  }
  const layout = createLayout(def, look, { laid: () => laidOf(def, state.flags), place: (piece, place) => void runtime.dispatch({ type: "place", piece, place }), turn: (piece, by) => void runtime.dispatch({ type: "turnPiece", piece, by }) });
  const flow = createFlow({ runtime, board: BOARD, look, near: () => seen.near++, home: () => seen.home++, table: (on) => { seen.table = on; } });
  const run = (sec: number) => { for (let t = 0; t < sec; t += STEP) { runtime.tick(STEP * 1000); flow.update(STEP); } };
  const open = () => { void runtime.runEffects(table.verbs.use!); run(STEP); };
  const lay = (order = ORDER, turned: Record<string, number> = {}) => order.forEach((id, i) => {
    const wanted = Object.values(def.solution).find((s) => s.piece === id)!.turn! + (turned[id] ?? 0);
    while (laidOf(def, state.flags)[id]!.turn !== wanted % def.turns!) layout.turn(id, 1);
    layout.drop(id, [0.01, layout.slots()[i]!.z]);
  });
  const save = () => { assert.deepEqual(runtime.dispatch({ type: "save" }), { ok: true }); return store; };
  return { save, runtime, state, layout, flow, seen, said, run, open, lay, has: (flag: string) => state.flags.has(`k1.r01.${flag}`) };
}

test("FA-E-62: Richtig gelegt und geklebt ergibt den geraden Schlüssel, mit vier Stücken geschieht nichts", () => {
  const s = scene(); s.open();
  assert.deepEqual([s.flow.phase, s.seen], ["open", { near: 1, home: 0, table: true }]);
  s.lay(); s.layout.drop("wulst", [0.2, 0]); s.flow.confirm();
  assert.equal(s.flow.phase, "open", "Mit losen Stücken klebt nichts");
  s.lay(); s.flow.confirm();
  assert.deepEqual([s.flow.phase, s.flow.wrong, s.seen.table], ["glue", false, false]);
  s.run(TIMES.end - 0.2); assert.deepEqual([s.flow.phase, s.has("gerade")], ["glue", false], "Der Leim ist noch nicht fest");
  s.run(3);
  assert.deepEqual([s.has("gerade"), s.has("schief"), s.flow.phase, s.seen.home, s.flow.out], [true, false, "idle", 1, false]);
  assert.deepEqual([s.state.inventory.has("lagerschluessel"), s.state.inventory.has(KEY)], [true, false]);
});

test("FA-E-62: Jede falsche Drehung und jede vertauschte Nachbarschaft ergibt den krummen Schlüssel", () => {
  const cases = [...IDS.flatMap((id) => Array.from({ length: def.turns! - 1 }, (_, i) => ({ turned: { [id]: i + 1 }, order: ORDER }))),
    ...ORDER.slice(1).map((_, i) => ({ turned: {}, order: ORDER.with(i, ORDER[i + 1]!).with(i + 1, ORDER[i]!) }))];
  assert.equal(cases.length, 39);
  for (const { turned, order } of cases) {
    const s = scene(); s.open(); s.lay(order, turned); s.flow.confirm(); s.run(TIMES.end + 1);
    assert.deepEqual([s.has("gerade"), s.has("schief"), s.state.inventory.has("lagerschluessel"), s.flow.out], [false, true, false, false], JSON.stringify([turned, order]));
  }
});

test("FA-E-62: Weglegen kostet nichts, danach und nach dem Laden liegt alles wie zuvor", () => {
  const s = scene(); s.open(); s.layout.turn("bart", 1); s.layout.drop("bart", [0, s.layout.slots()[2]!.z]); s.layout.drop("griff", [-0.18, 0.1]);
  const seen = (o: typeof s, ids = IDS) => JSON.stringify(ids.map((id) => [o.layout.restOf(id), o.layout.angleOf(id)])), before = seen(s);
  s.flow.leave(); s.run(1);
  assert.deepEqual([s.flow.phase, s.state.board, s.seen, s.flow.out, s.said], ["idle", undefined, { near: 1, home: 1, table: false }, true, []]);
  s.open(); assert.deepEqual([s.flow.phase, seen(s)], ["open", before]);
  s.flow.leave(); s.run(1);
  const again = scene({ saved: s.save() }); again.run(STEP);
  assert.deepEqual([again.flow.out, again.layout.numberOf("bart"), again.layout.angleOf("bart")], [true, 3, s.layout.angleOf("bart")]);
  again.open(); again.lay(); again.flow.confirm(); again.run(TIMES.end + 1); assert.ok(again.has("gerade"));
});

test("FA-E-62: Ohne Leim klebt nichts, es fehlt nur ein Satz weit, und der Tisch bleibt offen", () => {
  const s = scene({ glue: false }); s.open(); s.lay(); s.flow.confirm(); s.run(0.2);
  assert.deepEqual([s.flow.phase, s.said, s.has("gerade"), s.has("schief")], ["open", ["So liegt er. Jetzt fehlt nur noch Leim."], false, false]);
});

test("FA-E-62: Ein Spielstand von vorher, mitten im Rätsel, geht am Tisch weiter", () => {
  const old = scene({ flags: ["k1.r01.ausgelegt", "k1.r01.bart-rechts", "k1.r01.kerbe-links"] }).save(), s = scene({ saved: old });
  assert.ok(s.has("ausgelegt") && s.state.inventory.has(KEY));
  void s.runtime.runEffects(table.useItem!.bindeleim!); s.run(STEP);
  assert.equal(s.flow.phase, "open", "Der Leim auf dem Tisch öffnet ihn");
  s.lay(); s.flow.confirm(); s.run(TIMES.end + 1); assert.ok(s.has("gerade"));
});

test("FA-E-62: Mit dem Splitter gelöst liegt nichts mehr auf dem Tisch", () => {
  const s = scene(); s.open(); s.lay(); s.flow.leave(); s.run(1);
  void s.runtime.runEffects(IDS.map(() => ({ type: "removeItem" as const, item: KEY }))); s.run(STEP);
  assert.equal(s.flow.out, false);
});

test("FA-E-62: Längen, Umrisse und Unterlage im Raum passen zum Modell", () => {
  const round = (v: number) => Math.round(v * 1e4) / 1e4;
  for (const [id, { long, outline }] of Object.entries(look.pieces)) {
    assert.equal(long, longOf(id), id);
    assert.deepEqual(outline, BLOBS[id as PieceId].map(({ from, to, r }) => [...from, ...to, r].map((v) => round(v) + 0)), id);
  }
  assert.deepEqual([look.mat.size, look.mat.round, look.column.empty], [[MAT.wide, MAT.deep], MAT.round, PITCH]);
});

test("FA-E-62: Die Kamera schneidet an den Tisch, fährt ruhig heran und schneidet zurück", () => {
  const world = worlds.get(ROOM)!, frame = createRoomFrame(world.frame), push = pushIn(world.cameras[look.camera]!), at = (t: number) => poseOf(seenAt(push, t, false));
  const home = viewIn({ world, frame } as unknown as StageRoom, standardGoal(frame, standardView(world), [900, 490]));
  assert.ok(isCalm(calmOf(at, 0, PUSH_SEC + 0.5, 0.02)), "Die Fahrt an den Tisch ist unruhig");
  assert.ok(!alike(push.from, home), "Der Schnitt zeigt fast dasselbe Bild");
  assert.deepEqual([0.4, PUSH_SEC, 30].map((t) => wayHome(push, t, home, false).sec), [0, 0, 0]);
  assert.deepEqual(seenAt(push, 0, true), push.to, "„Bewegung verringern“ fährt nicht");
});
