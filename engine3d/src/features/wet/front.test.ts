// Die wandernde Front der Nässekarte: Reihenfolge, Aufwand je Schritt und dass sie keine Streifen hinterlässt.
import assert from "node:assert/strict";
import test from "node:test";
import { AT_ONCE, createFront, sortCells } from "./front.ts";
import type { Spot } from "./grid.ts";
import { CLOSE_TIME, createWetPaint, DRY_TIME, type WetMap, type WetState } from "./paint.ts";
import { filmOf } from "./testFilm.ts";

test("FA-E-42: Jeder Bildpunkt steht einmal in der Reihenfolge, der mit dem kleinsten Rang zuerst", () => {
  const rank = Float32Array.from({ length: 5000 }, (_, i) => ((i * 7919) % 5000) / 4999), { cells, starts } = sortCells(Uint32Array.from(rank, (_, i) => i), rank);
  assert.equal(new Set(cells).size, rank.length);
  assert.equal(starts.at(-1), rank.length);
  for (let n = 1; n < cells.length; n++) assert.ok(rank[cells[n]!]! > rank[cells[n - 1]!]! - 1 / 1000);
});

test("FA-E-42: Ein Schritt rechnet nur die Front und nie viel auf einmal, am Ende ist jeder Bildpunkt fertig", () => {
  const size = 200_000, order = sortCells(Uint32Array.from({ length: size }, (_, i) => i), Float32Array.from({ length: size }, (_, i) => i / size)), share = new Float32Array(size);
  const front = createFront({ next: () => ({ done: true, value: order }) }, { length: 20, edge: 5 });
  let most = 0, total = 0, busy = true;
  for (let i = 0; busy && i < 700; i++) {
    let drawn = 0;
    busy = front.step(1 / 30, (cells, from, to, v) => { drawn += to - from; for (let n = from; n < to; n++) { assert.ok(v >= share[cells[n]!]!); share[cells[n]!] = v; } });
    most = Math.max(most, drawn); total += drawn;
  }
  assert.ok(!busy && most < AT_ONCE * 1.1, `${most} in einem Schritt`);
  assert.ok(total / 600 < 0.4 * size, "der Rest steht still");
  assert.ok(share.every((v) => v === 1));
});

/** Bildpunkte, die aus ihren beiden Nachbarn nach derselben Seite um mehr als 12 herausragen: über und unter ihnen, links und rechts */
function spikes(map: WetMap): [rows: number, columns: number] {
  const { width, height } = map, data = filmOf(map);
  const count = (o: number) => { let n = 0; for (let k = 1; k < height - 1; k++) for (let i = k * width + 1; i < (k + 1) * width - 1; i++) { const a = data[i]! - data[i - o]!, b = data[i]! - data[i + o]!; if (a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) > 12) n++; } return n; };
  return [count(width), count(1)];
}
const ROOM: Spot[] = [[0, 0], [9.4, 0], [9.4, 7.6], [0, 7.6]], ISLAND: Spot[] = [[5, 4.3], [7.9, 4.3], [7.9, 7.5], [5, 7.5]];

test("FA-E-42: Die Front zieht ohne Zeilenstreifen über den Boden, beim Schließen und beim Trocknen", () => {
  const cases: [from: WetState, wet: boolean, seconds: number, limit: number][] = [["insel", true, CLOSE_TIME, 60], ["trocken", true, CLOSE_TIME, 150], ["nass", false, DRY_TIME, 40]];
  for (const [from, wet, seconds, limit] of cases) {
    const p = createWetPaint({ ring: ROOM, dry: ISLAND });
    p.reset(from);
    for (let i = 1; i <= seconds * 60; i++) {
      p.update(1 / 60, { wet, island: false });
      if (i % 9 === 0) { const [rows, columns] = spikes(p.map); assert.ok(rows <= limit && columns <= limit, `aus „${from}“ nach ${(i / 60).toFixed(2)} s: ${rows} Bildpunkte ragen aus ihrer Spalte, ${columns} aus ihrer Zeile`); }
    }
  }
});
