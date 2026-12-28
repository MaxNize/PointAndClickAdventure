// Die Namen auf den Tischen: Jeder liegt ganz auf dem Holz unter seiner Lampe und unter keinem Gegenstand. Das Fenster zeigt auf seiner Achse den Stein.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { V2 } from "../kit/solid.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { DEPTH } from "../aussicht-korridor/ring.ts";
import { STONE, scaleAt } from "../aussicht-korridor/brush.ts";
import { TURN } from "../festsaal-aussicht/index.ts";
import { WINDOW } from "../festsaal-huelle/measures.ts";
import { cutsOf, widthOf } from "./letters.ts";
import { CUP, PLATE_R, PLATES } from "../festsaal-tische/plan.ts";
import { AXIS, LAMPS, namePlace, PLATE, rowsOf, TABLE } from "./plan.ts";

type Grey = { box: number[]; at: number[]; turn?: number };
type Item = { id: string; at: [number, number]; elevation?: number; grey?: Grey[] };
const { assets } = JSON.parse(readFileSync(`${ROOT}kapitel1/world3d/festsaal/base.json`, "utf8")) as { assets: Item[] };
const boxes = assets.filter((a) => /^festsaal-(tische|koffer|topf)$/.test(a.id)).flatMap(({ at, elevation = 0, grey }) => grey!.map(({ box, at: [x, y, z] }) => ({ x: at[0] / 200 + x!, y: elevation + y!, z: at[1] / 200 + z!, w: box[0]!, h: box[1]!, d: box[2]! })));
/** Teller und Becher stehen nur im Modell, mit denselben Maßen */
const dishes = PLATES.flatMap(({ at: [x, y, z], cup }) => [{ x, y, z, w: 2 * PLATE_R, h: 0.02, d: 2 * PLATE_R }, ...(cup ? [{ x, y, z: z + cup * CUP, w: 0.075, h: 0.09, d: 0.075 }] : [])]);

test("FA-E-40: Jeder Name liegt auf dem Tisch unter seiner Lampe, ganz auf dem Holz und unter keinem Gegenstand", () => {
  const tops = boxes.filter((b) => b.d > 4 && b.w > 0.8), things = [...boxes.filter((b) => b.y - b.h / 2 > 0.76), ...dishes];
  assert.ok(tops.length === 2 && things.length > 10);
  for (const lamp of LAMPS) {
    const [x, z] = namePlace(lamp), half = TABLE.most / 2, deep = 0.09;
    assert.ok(tops.some((t) => Math.abs(x - t.x) + half <= t.w / 2 + 0.001 && Math.abs(z - t.z) + deep <= t.d / 2 && Math.abs(TABLE.y - t.y - t.h / 2) < 0.002), `${lamp.id} liegt neben dem Holz`);
    assert.ok(Math.abs(x - lamp.at[0]) <= 0.6 && Math.abs(z - lamp.at[2]) < 0.01, `${lamp.id} liegt nicht unter seiner Lampe`);
    assert.deepEqual(things.filter((b) => Math.abs(b.x - x) < b.w / 2 + half && Math.abs(b.z - z) < b.d / 2 + deep).map((b) => `${lamp.id}: ${JSON.stringify(b)}`), []);
  }
});

test("FA-E-40: Jede Zeile passt in den Kasten, und kein Buchstabe hat eine Mitte, die herausfiele", () => {
  for (const { id, name } of LAMPS) for (const row of rowsOf(name)) {
    const most = PLATE.size[0] - 0.11, cuts = cutsOf({ ...row, most }, () => 0.5), xs = cuts.flat().map(([x]) => x), ys = cuts.flat().map(([, y]) => y);
    assert.ok(Math.max(...xs) - Math.min(...xs) <= most + 0.02 && Math.max(...ys) < PLATE.size[1] / 2 - 0.035 && Math.min(...ys) > -PLATE.size[1] / 2 + 0.035, `${id}: ${row.text} (${widthOf(row.text).toFixed(1)})`);
    // Kein Schnitt berührt einen anderen, dazwischen steht immer ein Steg
    const inside = ([x, y]: V2, ring: V2[]) => ring.reduce((odd, [ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length]!; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd; }, false);
    assert.deepEqual(cuts.flatMap((a, i) => cuts.filter((b, j) => i !== j && b.some((p) => inside(p, a)))), [], `${id}: ${row.text}`);
  }
});

test("FA-E-40: Die Achse des Fensters trifft den Stein der Aussicht auf 10 cm", () => {
  const place = assets.find((a) => a.id === "festsaal-aussicht")!.at[0] / 200, bearing = (STONE[0] * scaleAt(DEPTH)) / DEPTH - (TURN * Math.PI) / 180;
  assert.equal(WINDOW.x, AXIS);
  assert.ok(Math.abs(place + Math.sin(bearing) * DEPTH - AXIS) < 0.1);
});
