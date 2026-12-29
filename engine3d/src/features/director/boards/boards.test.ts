// Bretter im Raum (FA-E-62) ohne Browser: Einrasten, lose Stücke, Greifen und Tasten, Text für Vorleser, Prüfung der Daten.
import assert from "node:assert/strict";
import test from "node:test";
import { placeOn, refusal } from "@engine/core/board/plan.ts";
import { place, turn, type Laid } from "@engine/core/board/rules.ts";
import type { PlanBoard, SolveBoard } from "@engine/core/schema/index.ts";
import { boardLook, type BoardLook } from "../../../world/boardSchema.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import { checkBoards } from "./check.ts";
import { createGrip } from "./hand.ts";
import { createLayout } from "./layout.ts";
import { createMotion, type Hand } from "./motion.ts";
import { toldOf } from "./told.ts";

/** Ohne Raum: Plätze heißen nach ihrer Nummer. */
const NOWHERE = { content: { rooms: new Map() }, state: {} } as unknown as Parameters<typeof toldOf>[2];
const NONE: Hand = { at: [0, 0], direct: false }, wait = { type: "wait", ms: 4000 } as const;
const def: SolveBoard = {
  schemaVersion: 1, id: "probe", pieces: { a: { text: "Stück A" }, b: { text: "Stück B" }, c: { text: "Stück C" } }, places: [{ id: "p1" }, { id: "p2" }, { id: "p3" }], turns: 8,
  solution: { p1: { piece: "a" }, p2: { piece: "b" }, p3: { piece: "c" } }, after: "end", solved: [wait], wrong: [wait],
};
const one = (id: string, at: [number, number], long = 0.05) => ({ node: `part:${id}`, long, at, outline: [[0, 0, 0, 0.01, 0.01]] });
const look: BoardLook = boardLook.parse({
  asset: "probe", position: [0, 0, 0], camera: "nah", when: { flag: "da" }, mat: { node: "part:matte", size: [0.5, 0.32], round: 0.03, thick: 0.01 }, column: { foot: 0.1, empty: 0.05, wide: 0.04 },
  pieces: { a: { ...one("a", [-0.15, 0], 0.08), turned: 2 }, b: one("b", [0.15, 0]), c: one("c", [0.15, 0.1]) }, glue: { seams: ["part:n1", "part:n2"] },
});
function table() {
  let laid: Laid = { a: { turn: 0 }, b: { turn: 0 }, c: { turn: 0 } };
  return createLayout(def, look, { laid: () => laid, place: (id, to) => { laid = place(laid, id, to ?? undefined); }, turn: (id, by) => { laid = turn(laid, id, by, 8); } });
}

test("FA-E-62: Plätze stapeln sich nach der Länge der Stücke, belegte tauschen, lose Stücke liegen nie übereinander", () => {
  const t = table();
  assert.deepEqual(t.slots().map((s) => Math.round(s.z * 1000)), [-25, 25, 75]);
  t.drop("a", [0, 0.075]); assert.deepEqual(t.slots().map((s) => Math.round(s.z * 1000)), [-55, -5, 60]);
  t.drop("b", [0.01, 0.06]); assert.deepEqual([t.numberOf("a"), t.numberOf("b"), t.restOf("a")[0]], [0, 3, 0.15]);
  t.drop("a", [0, -0.02]); t.drop("a", [0, 0.075]); assert.deepEqual([t.numberOf("a"), t.numberOf("b")], [3, 1]);
  for (const id of t.ids) t.drop(id, [0.15, 0.02]);
  const at = t.ids.map((id) => t.restOf(id));
  for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.045, `${a} ${b}`);
});

test("FA-E-62: Einrasten läuft für jedes Stück gleich ab, egal was dorthin gehört, nach 0,3 s liegt es still", () => {
  const paths = ["b", "c"].map((id) => {
    const t = table(), m = createMotion(t), z = t.slots()[2]!.z, line: number[] = [];
    for (let i = 0; i < 60; i++) m.update(1 / 60, { held: id, at: [0.03, z + 0.01], direct: true }, false);
    t.drop(id, [0.03, z + 0.01]);
    for (let i = 0; i < 18; i++) { m.update(1 / 60, NONE, false); const p = m.poses.get(id)!; line.push(p.x, p.y, p.z - z); }
    return line.map((v) => Math.round(v * 1e5));
  });
  assert.deepEqual(paths[0], paths[1]);
  assert.ok(paths[0]!.slice(-3).every((v) => Math.abs(v) < 40), String(paths[0]!.slice(-3)));
});

test("FA-E-62: Mit verringerter Bewegung springt alles ans Ziel und nichts hebt sich", () => {
  const t = table(), m = createMotion(t);
  m.update(1 / 60, { held: "a", at: [0.02, 0.05], direct: false }, true);
  const { x, z, y, angle } = m.poses.get("a")!;
  assert.deepEqual([...[x, z, y].map((v) => Math.round(v * 1e6) / 1e6), Math.round((angle * 180) / Math.PI)], [0.02, 0.05, 0, 90]);
});

test("FA-E-62: Nehmen, führen, drehen und ablegen, mit der Hand und mit Pfeilen", () => {
  const t = table(), g = createGrip(() => t);
  assert.deepEqual([g.under([0.15, 0.03]), g.under([0, 0])], ["b", undefined]);
  g.take("b", [0.16, 0.01]); g.lead([0.01, 0.085]); g.turn(1); g.put();
  assert.deepEqual([t.numberOf("b"), Math.round((t.angleOf("b") * 180) / Math.PI), g.known(), g.hand.held], [3, 45, true, undefined]);
  g.take("c"); g.steer(-1, 0); assert.deepEqual(g.hand.at, [0, 0.1]);
  g.steer(0, -1); g.steer(0, -1); g.steer(0, -1); g.put(); assert.equal(t.numberOf("c"), 1);
  g.take("b"); g.drop(); assert.equal(t.numberOf("b"), 3, "Losgelassen kehrt es zurück");
});

test("FA-E-62: Vorleser hören, was man sieht: Stück, Ort und Drehung, nie ob es stimmt", () => {
  const t = table(), said = (hand: Partial<Hand>) => toldOf({ def, layout: t }, { ...NONE, ...hand }, NOWHERE);
  assert.deepEqual([said({}), said({ focus: "a" }), said({ held: "b" })], ["", "Stück A, liegt lose, um 90° gedreht", "Stück B, in der Hand"]);
  t.drop("a", [0, -0.02]); t.drop("b", [0, 0.075]);
  assert.deepEqual([said({ focus: "a" }), said({ focus: "b" })], ["Stück A, Platz 1, um 90° gedreht", "Stück B, Platz 3"]);
});

/** Karte (FA-E-74): a passt auf p1, b auf p2, c steht nicht zur Wahl. */
const plan: PlanBoard = {
  schemaVersion: 1, id: "karte", rule: "plan", pieces: { a: { text: "Zofe", refused: "Nein." }, b: { text: "Amme", refused: "Nie." }, c: { text: "Koch", refused: "Nicht ich." } },
  places: [{ id: "p1", accepts: ["a"] }, { id: "p2", accepts: ["b"] }, { id: "p3", accepts: ["c"] }], taken: { p1: [], p2: [], p3: [] }, empty: { p1: [], p2: [], p3: [] },
};

test("FA-E-74: Ein unpassendes Stück kehrt an seinen Ort zurück, eines ohne erfüllte Bedingung lässt sich nicht greifen", () => {
  let laid: Laid = { b: { turn: 0 }, a: { turn: 0 } };
  const t = createLayout(plan, look, { laid: () => laid, place: (id, to) => { if (to === null || !refusal(plan, id, to)) laid = placeOn(plan, laid, id, to ?? undefined); }, turn() {} }), g = createGrip(() => t);
  assert.deepEqual([t.ids, t.all], [["b", "a"], ["a", "b", "c"]]);
  const [first, second] = t.slots().map((s) => s.z) as [number, number], before = t.restOf("a");
  t.drop("a", [0, second]); assert.deepEqual([t.numberOf("a"), t.restOf("a")], [0, before], "Lose bleibt lose");
  t.drop("a", [0, first]); t.drop("a", [0, 0.08]); assert.equal(t.numberOf("a"), 1, "Wer steht, bleibt stehen");
  assert.deepEqual([g.under([0.15, 0.1]), g.under([0.15, 0])], [undefined, "b"], "c liegt nicht da");
  const m = createMotion(t); m.update(1 / 60, NONE, false); assert.equal(m.poses.size, 3);
});

test("FA-E-74: Vorleser hören am Tisch denselben Namen des Platzes wie bei den Papierstreifen", () => {
  const def = { ...plan, places: plan.places.map((p) => ({ ...p, text: `Ort ${p.id}` })) }, laid: Laid = { a: { place: "p1", turn: 0 }, b: { turn: 0 }, c: { turn: 0 } };
  const layout = createLayout(def, look, { laid: () => laid, place() {}, turn() {} }), flat = { ...layout, angleOf: () => 0 };
  assert.equal(toldOf({ def, layout: flat }, { ...NONE, focus: "a" }, NOWHERE), "Zofe, Ort p1");
  assert.equal(toldOf({ def: plan, layout: flat }, { ...NONE, focus: "a" }, NOWHERE), "Zofe, Platz 1");
});

test("FA-E-62: room3d.board-look meldet jede Angabe, die nicht zu Brett, Raum oder Modell passt", () => {
  const nodes = new Map([["probe", ["part:a", "part:b", "part:c", "part:matte", "part:n1", "part:n2"]]]);
  const found = (change: Partial<BoardLook> = {}, board: Partial<SolveBoard> | PlanBoard = {}, name = "probe") => {
    const room = { room: { id: "raum", cameras: { nah: {} }, boards: { [name]: { ...look, ...change } } }, origins: new Map() } as unknown as ComposedRoom;
    return checkBoards(room, { boards: new Map([["probe", { def: "rule" in board ? board as PlanBoard : { ...def, ...board as Partial<SolveBoard> }, file: "" }]]) }, nodes).map((i) => `${i.code} ${i.path}`);
  };
  assert.deepEqual(found(), []);
  const { a, b } = look.pieces, CODE = "room3d.board-look boards.probe";
  assert.deepEqual(found({}, {}, "anders"), ["room3d.board-look boards.anders"]);
  assert.deepEqual(found({ camera: "fern" }), [`${CODE}.camera`]);
  assert.deepEqual(found({ pieces: { a: a!, b: b! } }), [`${CODE}.pieces`]);
  assert.deepEqual(found({ pieces: { ...look.pieces, d: a! } }), [`${CODE}.pieces.d`]);
  assert.deepEqual(found({}, { turns: 2 }), [`${CODE}.pieces.a.turned`]);
  assert.deepEqual(found({ glue: { seams: ["part:n1"] } }), [`${CODE}.glue.seams`]);
  assert.deepEqual(found({ glue: { seams: ["part:n1", "part:weg"] } }), [`${CODE}.glue.seams[1]`]);
  assert.deepEqual(found({}, { wrong: [{ type: "wait", ms: 3000 }] }), [`${CODE}.glue`]);
  assert.deepEqual(found({}, { wrong: [], after: "keep" }), []);
  // Eine Karte klebt nicht, und nichts dreht sich (FA-E-74).
  assert.deepEqual(found({}, plan), [`${CODE}.pieces.a.turned`, `${CODE}.glue`]);
  assert.deepEqual(found({ glue: undefined, pieces: { ...look.pieces, a: b! } }, plan), []);
  // Namen der Stationen sieht man auf dem Tisch nicht.
  const names = { ...plan, places: plan.places.map((p) => ({ ...p, text: `Ort ${p.id}` })) };
  assert.deepEqual(found({ glue: undefined, pieces: { ...look.pieces, a: b! } }, names), [CODE]);
  // An der Grenze schließt das Brett immer, auch mit `keep`.
  const limit = (ms: number): Partial<SolveBoard> => ({ wrong: [], after: "keep", limit: { count: 2, effects: [{ type: "wait", ms }] } });
  assert.deepEqual([found({}, limit(3000)), found({}, limit(4000))], [[`${CODE}.glue`], []]);
});
