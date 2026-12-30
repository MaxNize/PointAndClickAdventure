// Das Schlüsselbrett aus Kapitel 1 in Zahlen (FA-E-62), am echten Eintrag gemessen, bevor Bretter Papier und Neigung lernten: Plätze,
// Ablage, Treffer, Pfeile und Höhen. Wird hier etwas rot, verhält sich das Brett am Werktisch anders als abgenommen.
import assert from "node:assert/strict";
import test from "node:test";
import { place, turn, type Laid } from "@engine/core/board/rules.ts";
import type { SolveBoard } from "@engine/core/schema/index.ts";
import { GAMES } from "../../../../tools/lib/games.mjs";
import { loadGame } from "../../../world/loadGame.ts";
import { createGrip } from "./hand.ts";
import { createLayout, type Spot } from "./layout.ts";
import { createMotion, type Hand } from "./motion.ts";

const { content, worlds } = loadGame(GAMES.kapitel1!), def = content.boards.get("schluessel")!.def as SolveBoard, look = worlds.get("professorenzimmer")!.boards.schluessel!;
const IDS = ["griff", "kerbe", "wulst", "schaft", "bart"], mm = (all: readonly number[]) => all.map((v) => Math.round(v * 1e4) / 10 + 0);
function table() {
  let laid: Laid = Object.fromEntries(IDS.map((id) => [id, { turn: 0 }]));
  const layout = createLayout(def, look, { laid: () => laid, place: (id, to) => { laid = place(laid, id, to ?? undefined); }, turn: (id, by) => { laid = turn(laid, id, by, def.turns!); } });
  return { layout, grip: createGrip(() => layout), rows: () => layout.slots().map(({ z, long }) => mm([z, long])) };
}
/** Was unter jedem Punkt eines Rasters von 2 cm liegt, eine Zeile je z von hinten nach vorn */
const raster = (at: (spot: Spot) => string | undefined) => Array.from({ length: 17 }, (_, j) => Array.from({ length: 25 }, (_, i) => at([(i - 12) * 0.02, (j - 8) * 0.02])?.at(-1) ?? ".").join(""));

test("FA-E-62: Schlüsselbrett: Plätze und Treffer liegen auf den Zehntelmillimeter wie abgenommen", () => {
  const { layout, grip, rows } = table();
  assert.deepEqual(rows(), [[-80, 46], [-34, 46], [12, 46], [58, 46], [104, 46]]);
  assert.deepEqual(raster(grip.under), [".........................", ".........................", "...ffff...........ee.....", "..fffff..........eeee....", "..fffff..........eeee....", "..fffff...........ee.....", "...fff...................", ".........................", "...................tttt..", "...................tttt..", "...................tttt..", ".....tt..................", "....tttt..........tt.....", "....tttt.........tttt....", ".....tt..........tttt....", "..................tt.....", "........................."]);
  assert.deepEqual(raster(layout.slotAt), [".........................", "..........11111..........", "..........11111..........", "..........11111..........", "..........11111..........", "..........11111..........", "..........22222..........", "..........22222..........", "..........33333..........", "..........33333..........", "..........44444..........", "..........44444..........", "..........44444..........", "..........55555..........", "..........55555..........", "..........55555..........", "..........55555.........."]);
  IDS.forEach((id, i) => layout.drop(id, [0.01, layout.slots()[i]!.z]));
  assert.deepEqual(rows(), [[-94, 74], [-34, 46], [12, 46], [58, 46], [104, 46]]);
  assert.deepEqual(raster(grip.under), [".........................", "...........fff...........", "..........fffff..........", "..........fffff..........", "..........fffff..........", "..........fffff..........", "...........eee...........", "...........eee...........", "...........ttt...........", "...........ttt...........", "...........ttt...........", "...........ttt...........", "...........ttt...........", "...........ttt...........", "...........ttt...........", "............t............", "........................."]);
});

test("FA-E-62: Schlüsselbrett: Lose Stücke kommen dort zu liegen, wo sie immer lagen", () => {
  const { layout } = table(), drops: Spot[] = [[0.06, 0], [-0.07, 0.05], [0.2, 0.15], [0.13, -0.09], [-0.24, -0.16], [0.17, 0.03], [0.1, 0.1], [-0.13, 0.09], [0.092, -0.06]];
  const at = drops.map((spot, i) => { const id = IDS[i % IDS.length]!; layout.drop(id, spot); return mm(layout.restOf(id)); });
  assert.deepEqual(at, [[100, 0], [-96.7, 45.1], [200, 125], [130, -90], [-205, -125], [170, 30], [100, 100], [-130, 90], [92, -60]]);
  for (const id of IDS) layout.drop(id, [0.15, 0]);
  assert.deepEqual(IDS.map((id) => mm(layout.restOf(id))), [[150, 0], [192.4, 42.4], [205, 108.3], [205, 125], [205, 125]]);
  // Tauschen: Was auf dem Platz lag, geht dorthin, woher das andere kam.
  layout.drop("griff", [0, 0.1]); layout.drop("bart", [0, 0.1]);
  assert.deepEqual([layout.numberOf("griff"), layout.numberOf("bart"), mm(layout.restOf("griff"))], [0, 5, [205, 125]]);
});

test("FA-E-62: Schlüsselbrett: Pfeile, Rand und Höhen bleiben gleich", () => {
  const { layout, grip } = table(), { hand } = grip, seen: number[][] = [], step = (dx: number, dz: number) => { grip.steer(dx, dz); seen.push(mm(hand.at)); };
  grip.take("griff"); step(1, 0); step(0, 1); step(0, 1); step(0, -1); step(1, 0); step(0, 1); step(0, 1); step(-1, 0); step(-1, 0);
  grip.take("griff", [-0.15, -0.08]); grip.lead([0.4, 0.4]); seen.push(mm(hand.at)); grip.lead([-0.4, -0.4]); seen.push(mm(hand.at));
  assert.deepEqual(seen, [[0, -85], [0, -34], [0, 12], [0, -34], [140, -34], [140, 26], [140, 86], [0, 86], [-140, 86], [230, 150], [-230, -150]]);
  const heights = (still: boolean) => {
    const m = createMotion(layout), rest: Hand = { at: [0, 0], direct: false };
    return [{ ...rest, held: "griff" }, { ...rest, focus: "griff" }, { ...rest, hover: "griff" }, rest].map((h) => { for (let i = 0; i < 120; i++) m.update(1 / 60, h, still); return mm([m.poses.get("griff")!.y])[0]; });
  };
  assert.deepEqual([heights(false), heights(true)], [[18, 9, 4, 0], [0, 0, 0, 0]]);
});
