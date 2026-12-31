// Bretter aus Papier (FA-E-62) ohne Browser: breite Streifen greifen, ablegen und führen, freiwillige Felder und ihre Prüfung.
import assert from "node:assert/strict";
import test from "node:test";
import { place, turn, type Laid } from "@engine/core/board/rules.ts";
import type { SolveBoard } from "@engine/core/schema/index.ts";
import { BoxGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Ray, Vector3, type LightsNode, type NodeMaterial } from "three/webgpu";
import { float, lights } from "three/tsl";
import { boardLook, type BoardLook } from "../../../world/boardSchema.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import { checkBoards } from "./check.ts";
import { createGrip } from "./hand.ts";
import { createLayout, type Spot } from "./layout.ts";
import { createMotion } from "./motion.ts";
import { createPaper } from "./paper.ts";
import { spotUnder } from "./plane.ts";

const IDS = ["a", "b", "c", "d", "e", "f"], WIDE = 0.11, LONG = 0.034;
const def: SolveBoard = {
  schemaVersion: 1, id: "streifen", pieces: Object.fromEntries(IDS.map((id) => [id, { text: `Streifen ${id}` }])), places: IDS.map((_, i) => ({ id: `p${i}` })),
  solution: Object.fromEntries(IDS.map((piece, i) => [`p${i}`, { piece }])), solved: [], wrong: [],
} as unknown as SolveBoard;
const data = {
  asset: "blatt", material: "papier", position: [0, 0, 0], camera: "nah", when: { flag: "da" }, mat: { node: "part:blatt", size: [0.42, 0.24], round: 0.01, thick: 0.004, when: { flag: "da" } }, column: { foot: 0.102, empty: LONG, wide: WIDE },
  pieces: Object.fromEntries(IDS.map((id, i) => [id, { node: `part:${id}`, long: LONG, wide: WIDE, at: [i % 2 ? 0.14 : -0.14, (Math.floor(i / 2) - 1) * 0.06], outline: [[-0.04, 0, 0.04, 0, 0.016]] }])),
};
const look: BoardLook = boardLook.parse(data);
function table(board = def, seen = look) {
  const away = new Set<string>();
  let laid: Laid = Object.fromEntries(IDS.map((id) => [id, { turn: 0 }]));
  const layout = createLayout(board, seen, { laid: () => Object.fromEntries(Object.entries(laid).filter(([id]) => !away.has(id))), place: (id, to) => { laid = place(laid, id, to ?? undefined); }, turn: (id, by) => { laid = turn(laid, id, by, 4); } });
  return { layout, /** Diese stehen gerade nicht zur Wahl (FA-E-74). */ away, grip: createGrip(() => layout), /** Der Kern nimmt alles von den Plätzen (`resetBoard`). */ reset() { laid = Object.fromEntries(IDS.map((id) => [id, { turn: 0 }])); } };
}
/** Lose Streifen: ganz auf der Unterlage, neben den Plätzen, keiner über einem anderen */
function neat({ layout }: ReturnType<typeof table>, note: string) {
  const lying = IDS.filter((id) => !layout.numberOf(id)).map((id) => ({ id, at: layout.restOf(id) }));
  for (const [i, { id, at: [x, z] }] of lying.entries()) {
    assert.ok(Math.abs(x) + WIDE / 2 <= 0.21 && Math.abs(z) + LONG / 2 <= 0.12 && Math.abs(x) >= WIDE, `${note}: ${id} liegt bei ${x}, ${z}`);
    for (const o of lying.slice(i + 1)) assert.ok(Math.abs(x - o.at[0]) >= WIDE || Math.abs(z - o.at[1]) >= LONG, `${note}: ${id} und ${o.id} liegen übereinander`);
  }
}

test("FA-E-62: Breite, Papier und Bedingung der Unterlage sind freiwillig und haben Grenzen", () => {
  const bare = JSON.parse(JSON.stringify({ ...data, material: undefined, mat: { ...data.mat, when: undefined } }), (key, value: unknown) => (key === "wide" && value === WIDE ? undefined : value)) as { column: object };
  bare.column = data.column;
  assert.ok(boardLook.safeParse(bare).success, "Ohne die neuen Felder gilt alles wie bisher");
  assert.equal(boardLook.safeParse({ ...data, material: "holz" }).success, false);
  assert.deepEqual([0, 60, -1, 61].map((tilt) => boardLook.safeParse({ ...data, tilt }).success), [true, true, false, false]);
  assert.equal(boardLook.safeParse({ ...data, pieces: { a: { ...data.pieces.a, wide: 0 } } }).success, false);
});

test("FA-E-62: Ein breiter Streifen ist bis an den Rand greifbar, daneben nicht, auch gedreht", () => {
  const { grip } = table(), [x, z] = look.pieces.a!.at;
  assert.deepEqual([[0.054, 0], [-0.054, 0.016], [0.063, 0], [0, 0.025]].map(([a, b]) => grip.under([x + a!, z + b!])), ["a", "a", undefined, undefined]);
  const t = table({ ...def, turns: 4 }), [u, v] = t.layout.restOf("a");
  t.grip.take("a"); t.grip.turn(1); t.grip.drop();
  assert.deepEqual([t.layout.missOf("a", [u, v + 0.054]) < 0, t.layout.missOf("a", [u + 0.054, v]) < 0], [true, false], "Hochkant zählt die Höhe");
});

test("FA-E-62: Alle sechs Streifen auf eine Seite gelegt: Keiner liegt über einem anderen oder über dem Rand", () => {
  for (const at of [[0.15, 0], [-0.12, 0.11], [0.3, -0.3]] satisfies Spot[]) { const t = table(); for (const id of IDS) { t.layout.drop(id, at); neat(t, `${id} nach ${at}`); } }
});

test("FA-E-62: Nach langem Legen, Tauschen und Zurücknehmen liegt immer noch alles frei", () => {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, t = table();
  for (let i = 0; i < 1500; i++) {
    if (i % 25 === 24) t.reset();
    else t.layout.drop(IDS[Math.floor(random() * 6)]!, [(random() - 0.5) * 0.46, (random() - 0.5) * 0.28]);
    neat(t, `Schritt ${i}`);
  }
});

test("FA-E-62: Kommt ein Streifen wieder zur Wahl und an seinem Ort liegt inzwischen ein anderer, liegt er daneben", () => {
  const t = table(), at = t.layout.restOf("a");
  t.away.add("a"); t.layout.restOf("b"); t.layout.drop("b", at);
  assert.deepEqual(t.layout.restOf("b"), at, "Der Ort ist frei, solange a fehlt");
  t.away.clear(); neat(t, "a ist wieder da");
});

test("FA-E-62: Auf Papier geht jedes Material, auch eines mit nur einer festen Farbe", () => {
  const box = (name: string) => new Mesh(new BoxGeometry(), new MeshStandardMaterial({ name: `mat:${name}` })), root = new Group(), sheet = box("papier"), cut = box("schnitt"), skin = { light: float(1), trail: float(0) };
  root.add(sheet, cut);
  const paper = createPaper(lights([]) as unknown as LightsNode, { mat: skin, piece: skin } as unknown as Parameters<typeof createPaper>[1]);
  paper.dress(root, sheet);
  assert.ok([sheet, cut].every((m) => (m.material as unknown as NodeMaterial).colorNode));
  paper.dispose();
});

test("FA-E-62: Auf einem Blatt mit 35 Grad trifft die Maus auf den Millimeter, flach oder von unten gar nicht", () => {
  const room = new Group(), board = new Group(), HEIGHT = 0.0142; room.position.set(3, 0, -2); room.rotation.y = 0.6;
  board.position.set(1, 0.8, 0.5); board.rotation.x = MathUtils.degToRad(35); room.add(board); room.updateWorldMatrix(true, true);
  const world = ([x, z]: Spot, y = HEIGHT) => board.localToWorld(new Vector3(x, y, z)), eye = world([0.1, 0.4], 0.7);
  assert.ok(world([0, -0.1]).y > world([0, 0.1]).y + 0.1, "Hinten angehoben");
  for (const spot of [[0, 0], [0.2, -0.11], [-0.19, 0.1]] satisfies Spot[]) {
    const back = spotUnder(new Ray(eye, world(spot).sub(eye).normalize()), board, HEIGHT)!;
    assert.ok(Math.hypot(back[0] - spot[0], back[1] - spot[1]) < 1e-3, `${spot} wird ${back}`);
  }
  const from = (at: Spot, y: number) => { const p = world(at, y); return spotUnder(new Ray(p, world([0, 0]).sub(p).normalize()), board, HEIGHT); };
  assert.deepEqual([from([0, 1], HEIGHT + 0.02), from([0, 1], HEIGHT), from([0, 0.3], -0.5)], [undefined, undefined, undefined]);
});

test("FA-E-62: Mit Pfeilen geht ein Streifen neben die Plätze und zurück", () => {
  const { grip, layout } = table();
  grip.take("a"); grip.steer(1, 0); assert.equal(layout.slotAt(grip.hand.at), "p1"); grip.steer(1, 0);
  assert.ok(grip.hand.at[0] >= WIDE, `Er liegt noch auf den Plätzen: ${grip.hand.at[0]}`);
  grip.steer(-1, 0); grip.put(); assert.equal(layout.numberOf("a"), 2);
});

test("FA-E-62: Mit verringerter Bewegung liegt nur der gehaltene Streifen ein wenig höher", () => {
  const { layout } = table(), m = createMotion(layout);
  m.update(1 / 60, { held: "a", at: [0.14, 0], direct: true, focus: "b" }, true);
  assert.ok(m.poses.get("a")!.y > 0.001 && m.poses.get("a")!.y < 0.005);
  assert.equal(m.poses.get("b")!.y, 0);
});

test("FA-E-62: room3d.board-look meldet Streifen ohne Platz und Teile auf einer Unterlage, die verschwindet oder schräg steht", () => {
  const found = (change: Partial<BoardLook>) => checkBoards({ room: { id: "raum", cameras: { nah: {} }, boards: { streifen: { ...look, ...change } } }, origins: new Map() } as unknown as ComposedRoom, { boards: new Map([["streifen", { def, file: "" }]]) }).map((i) => `${i.code} ${i.path}`);
  const CODE = "room3d.board-look boards.streifen", { a } = look.pieces, other = (piece: object) => ({ pieces: { ...look.pieces, a: { ...a!, ...piece } } });
  assert.deepEqual(found({}), []);
  assert.deepEqual([found(other({ wide: 0.112 })), found({ column: { ...look.column, wide: 0.2 } }).slice(0, 1)], Array(2).fill([`${CODE}.pieces.a.wide`]), "breiter als die Plätze, kein Platz daneben");
  const longer = (long: number, count = 6) => found({ pieces: Object.fromEntries(Object.entries(look.pieces).map(([id, p]) => [id, { ...p, long }]).slice(0, count)) });
  // Jeder weggelassene Streifen ist selbst ein Befund. Darüber hinaus sind sechs und fünf mit 46 mm zu viele, vier nicht.
  assert.deepEqual([6, 5, 4].map((count) => longer(0.046, count).length - (6 - count)), [1, 1, 0]);
  assert.deepEqual([found(other({ at: [0.08, 0] })), found(other({ at: [0.17, 0] })), found(other({ at: [0.14, 0.11] }))], Array(3).fill([`${CODE}.pieces.a.at`]));
  assert.deepEqual(found({ mat: { ...look.mat, carries: ["part:stift"] } }), [`${CODE}.mat.carries`]);
  assert.deepEqual([35, 0].map((tilt) => found({ tilt, mat: { ...look.mat, when: undefined, carries: ["part:stift"] } })), [[`${CODE}.mat.carries`], []]);
});

test("FA-E-62: Ändert sich im Kern nichts, rechnet der Tisch die Lage nicht neu, und die Streifen liegen trotzdem gleich", () => {
  let laid: Laid = Object.fromEntries(IDS.map((id) => [id, { turn: 0 }]));
  const core = (same: boolean) => ({ laid: () => (same ? laid : { ...laid }), place: (id: string, to: string | null) => { laid = place(laid, id, to ?? undefined); }, turn() {} });
  const long = { ...look, pieces: { ...look.pieces, a: { ...look.pieces["a"]!, long: 0.05 } } }, quick = createLayout(def, long, core(true)), plain = createLayout(def, long, core(false)), both = () => [quick, plain].map((l) => [IDS.map((id) => l.restOf(id)), l.slots()]);
  const same = () => { const [a, b] = both(); assert.deepEqual(a, b); };
  same();
  const moves: [string, [number, number]][] = [["a", [0, 0.05]], ["b", [0, 0.05]], ["c", [0, -0.05]], ["b", [0.14, 0]], ["a", [-0.14, 0.03]], ["c", [0.14, 0.01]]];
  for (const [id, at] of moves) { const start = laid; quick.drop(id, at); laid = start; plain.drop(id, at); same(); }
  assert.equal(quick.slots(), quick.slots(), "die Plätze bleiben dasselbe Objekt");
  laid = Object.fromEntries(IDS.map((id) => [id, { turn: 0 }])); same();
});
