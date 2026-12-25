// Akzeptanzkriterium von FA-E-42: Vom Spielstand über die Bedingungen aus `floor.wet` bis zur Nässekarte.
import assert from "node:assert/strict";
import test from "node:test";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { floorWet } from "../../world/floorSchema.ts";
import { awayFrom, xOf, zOf, type Spot } from "./grid.ts";
import { createWetPaint, DRY_TIME } from "./paint.ts";
import { filmOf } from "./testFilm.ts";

const ROOM: Spot[] = [[0, 0], [6, 0], [6, 4], [0, 4]], AREA: Spot[] = [[1, 1], [4, 1], [4, 3], [1, 3]];
/** So weit ist der Rand des ungewischten Stücks wellig, m. Solange es trocken ist, gilt dort keins von beidem. */
const EDGE = 0.25;
const wet = floorWet.parse({ when: { not: { flag: "abend" } }, dry: { when: { not: { flag: "gewischt" } }, area: AREA } });
/** Was die Karte je Spielstand zeigen muss: auf `dry.area` und daneben */
const STATES: [flags: string[], inside: number, beside: number][] = [[[], 0, 255], [["gewischt"], 255, 255], [["abend"], 0, 0], [["abend", "gewischt"], 0, 0]];

test("FA-E-42: Jede Kombination von `when` und `dry.when` steht nach dem Übergang genau so in der Karte", () => {
  for (const [flags, inside, beside] of STATES) for (const start of ["insel", "trocken"] as const) {
    const p = createWetPaint({ ring: ROOM, dry: AREA }), state = { flags: new Set(flags), inventory: new Map<string, number>() }, away = awayFrom(AREA);
    p.reset(start);
    for (let i = 0; i < (DRY_TIME + 0.2) * 30; i++) p.update(1 / 30, { wet: evalCondition(wet.when, state), island: evalCondition(wet.dry!.when, state) });
    const { width, area } = p.map, data = filmOf(p.map), grid = { ...p.map, cell: area[2] / width };
    const wrong = data.filter((v, i) => { const d = away(xOf(grid, i % width), zOf(grid, Math.floor(i / width))); return (inside === beside || Math.abs(d) > EDGE) && v !== (d < 0 ? inside : beside); });
    assert.equal(wrong.length, 0, `Flags ${flags.join(", ") || "keine"}, vorher „${start}“`);
  }
});
