// Lose Streifen (FA-E-62): Wie viele finden immer einen freien Ort? Die Zahl aus `safeCount` hält, und mit einem mehr geht es schief.
import assert from "node:assert/strict";
import test from "node:test";
import type { Spot } from "./layout.ts";
import { areaOf, freeSpot, GAP, halfOf, safeCount, type Lying } from "./strips.ts";

const sheet = (wide: number, deep: number) => ({ mat: { node: "part:blatt", size: [wide, deep] as [number, number], round: 0.01, thick: 0.004 }, column: { foot: 0.1, empty: 0.034, wide: 0.11 } });
const same = (count: number, long: number): Spot[] => Array.from({ length: count }, () => halfOf({ wide: 0.11, long }, 1));
/** `count` Streifen, verschieden groß oder alle gleich */
const strips = (count: number, mixed: boolean, random: () => number): Spot[] => {
  const long = 0.02 + random() * 0.04;
  return mixed ? Array.from({ length: count }, () => halfOf({ wide: 0.06 + random() * 0.05, long: 0.02 + random() * 0.04 }, 1)) : same(count, long);
};
/** Am schlimmsten ist knapp weniger als eine Lücke zum Nachbarn, in die noch einer passt: Oft zielt einer genau dorthin. */
const aim = (z: number, long: number, near: Lying | undefined, random: () => number) => (near && random() < 0.6 ? near.at[1] + (random() < 0.5 ? -1 : 1) * (long + 2 * GAP) * (1.7 + random() * 0.29) : (random() - 0.5) * 2 * z);
/** Fehlender Abstand zwischen zwei Streifen, 0: genug */
const lacks = (a: Lying, b: Lying) => Math.max(0, Math.min(...([0, 1] as const).map((i) => a.half[i] + b.half[i] + GAP - Math.abs(a.at[i] - b.at[i]))));

test("FA-E-62: Sechs Streifen mit 34 mm gehen auf 24 cm Tiefe, mit 46 mm nur vier", () => {
  assert.deepEqual([0.034, 0.046].map((long) => safeCount(sheet(0.42, 0.24), same(6, long))), [6, 4]);
});

test("FA-E-62: Bis zur erlaubten Anzahl liegt nie ein Streifen über einem anderen, wie man auch ablegt", () => {
  let seed = 11, wider = 0;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let round = 0; round < 200; round++) {
    const look = sheet(0.4 + random() * (round % 2 ? 0.05 : 0.35), 0.16 + random() * 0.2), pool = strips(60, round % 3 === 0, random);
    // So viele wie erlaubt: Mit jedem weiteren Streifen kann die Grenze nur sinken.
    let count = 1; while (count < pool.length && safeCount(look, pool.slice(0, count + 1)) >= count + 1) count++;
    const halves = pool.slice(0, count), lying = new Map<number, Lying>();
    if (safeCount(look, halves) > 6) wider++;
    for (let step = 0; step < 25 * count; step++) {
      const i = Math.floor(random() * count), half = halves[i]!, { z } = areaOf(look, half);
      lying.delete(i);
      const near = [...lying.values()][Math.floor(random() * lying.size)], mine = { half, at: freeSpot([(random() - 0.5) * look.mat.size[0], aim(z, 2 * half[1], near, random)], half, [...lying.values()], look) };
      for (const o of lying.values()) assert.ok(lacks(mine, o) < 2e-6, `Runde ${round}, ${count} Streifen: ${lacks(mine, o)} m zu nah`);
      lying.set(i, mine);
    }
  }
  assert.ok(wider > 25, "Auch breite Unterlagen mit mehreren Bahnen");
});

test("FA-E-62: Einer mehr als erlaubt, und ungünstig abgelegt findet er keinen Ort", () => {
  /** So wenige Streifen sperren eine Strecke: Jeder sperrt nach beiden Seiten eine Größe samt Abstand. */
  const least = (space: number, size: number) => { let n = 1; while (space / n >= 2 * (size + GAP)) n++; return n; };
  const spread = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 0.5)) / n), seen = new Set<string>();
  for (let wide = 0.4; wide < 1.1; wide += 0.0131) for (let deep = 0.16; deep < 0.36; deep += 0.0033) for (const long of [0.03, 0.034, 0.046]) {
    const look = sheet(wide, deep), [half] = same(1, long) as [Spot], { from, x, z } = areaOf(look, half), lanes = least(x - from, 0.11), rows = least(2 * z, long), note = `${wide} × ${deep}, ${long}`;
    assert.equal(safeCount(look, [half]), 2 * lanes * rows, note);
    const lying = spread(from, x, lanes).flatMap((a) => spread(-z, z, rows).flatMap((b): Lying[] => [{ half, at: [a, b] }, { half, at: [-a, b] }]));
    assert.ok(lying.every((a, i) => lying.slice(i + 1).every((b) => lacks(a, b) < 1e-9)), `${note}: Die liegenden liegen frei`);
    const last = { half, at: freeSpot([x, 0], half, lying, look) };
    assert.ok(lying.some((o) => lacks(last, o) > 0), `${note}: ein Streifen mehr passt doch`);
    seen.add(`${lanes} ${rows}`);
  }
  assert.ok(seen.has("1 2") && seen.has("2 4"), [...seen].join(", "));
});
