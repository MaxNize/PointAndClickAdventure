// Kassetten des Blatts: zwei Spalten, drei Reihen Rechtecke und oben je ein Viertelbogen. Jede Form gibt es in jedem
// Abstand vom Rand mit gleich vielen Punkten, darum lassen sich Leisten und Füllungen einfach als Ringe verbinden.
import type { BufferGeometry } from "three";
import { finish, type V2 } from "../kit/solid.ts";
import { DOORWAY } from "../kit/doorway.ts";

/** Umriss der Kassette, `d` weiter innen. Gegen den Uhrzeigersinn, beginnt unten links. */
export type Coffer = (d: number) => V2[];

/** Halbe Breite des Mittelholzes, Halbmesser bis zum Randholz, Unter- und Oberkanten der drei unteren Reihen, Beginn der Bögen. */
export const GRID = { middle: 0.036, reach: 0.432, rows: [[0.196, 0.612], [0.682, 1.098], [1.168, 1.584]], arch: 1.654 } as const;

const mirror = (c: Coffer): Coffer => (d) => c(d).map(([x, y]): V2 => [-x, y]).reverse();
const square = (y0: number, y1: number): Coffer => (d) => [[GRID.middle + d, y0 + d], [GRID.reach - d, y0 + d], [GRID.reach - d, y1 - d], [GRID.middle + d, y1 - d]];
const quarter: Coffer = (d) => {
  const r = GRID.reach - d, x0 = GRID.middle + d, last = Math.acos(x0 / r), n = 6;
  return [[x0, GRID.arch + d], [r, GRID.arch + d], ...Array.from({ length: n + 1 }, (_, i): V2 => { const t = (last * i) / n; return [r * Math.cos(t), DOORWAY.spring + r * Math.sin(t)]; })];
};
export const COFFERS: readonly Coffer[] = [...GRID.rows.map(([a, b]) => square(a, b)), quarter].flatMap((c) => [c, mirror(c)]);
export const isArch = (i: number): boolean => i >= COFFERS.length - 2;

/** Ringe [Abstand vom Rand, Höhe] zu einem Streifen verbunden. Mit `tip` schließt eine Spitze auf dieser Höhe die Mitte. */
export function rings(shape: Coffer, profile: readonly V2[], tip?: number, crease = 24): BufferGeometry {
  const lines = profile.map(([d]) => shape(d)), n = lines[0]!.length, index: number[] = [];
  const points = lines.flatMap((line, k) => line.flatMap(([x, y]) => [x, y, profile[k]![1]]));
  for (let k = 0; k + 1 < profile.length; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); index.push(a, b, b + n, a, b + n, a + n); }
  if (tip !== undefined) {
    const inner = lines.at(-1)!, base = (profile.length - 1) * n, sum = inner.reduce(([a, b], [x, y]) => [a + x / n, b + y / n], [0, 0]);
    points.push(sum[0]!, sum[1]!, tip);
    for (let i = 0; i < n; i++) index.push(base + i, base + ((i + 1) % n), profile.length * n);
  }
  return finish({ points, index }, { crease });
}
