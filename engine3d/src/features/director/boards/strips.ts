// Breite Stücke auf der Unterlage (FA-E-62): Streifen mit `wide` × `long`. Man greift sie bis an den Rand, und lose liegen sie
// nebeneinander, nie auf den Plätzen und nie übereinander. Ohne Browser und ohne Szene, Meter wie in layout.ts.
import type { BoardLook } from "../../../world/boardSchema.ts";
import type { Spot } from "./layout.ts";

/** Abstand zwischen zwei Streifen, zu den Plätzen und zum Rand der Unterlage */
export const GAP = 0.004;
/** Ein Streifen, der lose liegt: Mitte und halbe Größe */
export type Lying = { at: Spot; half: Spot };
type Sizes = Pick<BoardLook, "mat" | "column">;

/** Halbe Größe auf der Unterlage. Lässt sich ein Streifen drehen, zählt der Kreis um ihn: So stößt er auch gedreht nirgends an. */
export function halfOf({ wide, long }: { wide?: number | undefined; long: number }, turns: number): Spot {
  const w = wide ?? long, round = Math.hypot(w, long) / 2;
  return turns > 1 ? [round, round] : [w / 2, long / 2];
}

/** Wo die Mitte eines losen Streifens liegen darf: `from` bis `x` neben den Plätzen, bis `z` nach vorn und hinten */
export const areaOf = ({ mat: { size: [wide, deep] }, column }: Sizes, half: Spot) => ({ from: column.wide / 2 + GAP + half[0], x: wide / 2 - GAP - half[0], z: deep / 2 - GAP - half[1] });

/**
 * So viele Streifen finden lose immer einen freien Ort, auch ungünstig abgelegt. Gerechnet wird, als wären alle so breit und so lang wie
 * der größte. Die Mitte darf auf einer Strecke der Länge `space` liegen, ein liegender sperrt davon weniger als `2 · (Größe + GAP)`. Eine
 * Seite ist also erst mit `fit(quer) · fit(längs)` Streifen dicht, und der letzte von doppelt so vielen findet noch Platz.
 */
export function safeCount(look: Sizes, halves: readonly Spot[]): number {
  const half: Spot = [Math.max(...halves.map(([w]) => w)), Math.max(...halves.map(([, l]) => l))], { from, x, z } = areaOf(look, half);
  const fit = (space: number, size: number) => Math.floor(space / (2 * (size + GAP)) + 1e-6) + 1;
  return 2 * fit(x - from, 2 * half[0]) * fit(2 * z, 2 * half[1]);
}

/** Wie weit ein Punkt neben einem gedrehten Streifen liegt, innen negativ. `angle` im Uhrzeigersinn von oben. */
export function beside([x, z]: Spot, [a, b]: Spot, angle: number, wide: number, long: number): number {
  const c = Math.cos(angle), s = Math.sin(angle), dx = x - a, dz = z - b;
  return Math.max(Math.abs(dx * c + dz * s) - wide / 2, Math.abs(dz * c - dx * s) - long / 2);
}

/** Fläche, auf der zwei Streifen samt Abstand übereinander lägen */
const over = ([x, z]: Spot, half: Spot, o: Lying) => {
  const w = half[0] + o.half[0] + GAP - Math.abs(x - o.at[0]), l = half[1] + o.half[1] + GAP - Math.abs(z - o.at[1]);
  return w > 1e-6 && l > 1e-6 ? w * l : 0;
};

/** Freier Ort, der `want` am nächsten liegt: dort selbst, sonst an einer Kante eines liegenden Streifens, notfalls auf der anderen Seite. */
export function freeSpot(want: Spot, half: Spot, lying: readonly Lying[], look: Sizes): Spot {
  const area = areaOf(look, half), clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
  const edges = (axis: 0 | 1) => lying.flatMap((o) => [-1, 1].map((side) => o.at[axis] + side * (o.half[axis] + half[axis] + GAP)));
  const aside = [want[0], ...edges(0)].map((x) => clamp(Math.abs(x), area.from, area.x)), xs = [...new Set(aside.flatMap((x) => [x, -x]))];
  const zs = [...new Set([want[1], ...edges(1)].map((z) => clamp(z, -area.z, area.z)))];
  const all = xs.flatMap((x) => zs.map((z): Spot => [x, z])).map((at) => ({ at, over: lying.reduce((sum, o) => sum + over(at, half, o), 0), far: Math.hypot(at[0] - want[0], at[1] - want[1]) }));
  return all.reduce((best, now) => (now.over - best.over || now.far - best.far) < 0 ? now : best).at;
}
