// Falten nach Plan statt nach Muster: Jede hat einen Zugpunkt, eine Richtung, einen Grat und läuft in eine ruhige Fläche aus. Dazu
// Nähte und Säume als Höhe auf der Fläche. Alle Maße in Metern auf dem abgewickelten Stoff: `a` quer, `b` längs.
import type { Vector3 } from "three";
import { clamp, mix, smooth, v3 } from "../kit/figur/shape.ts";
import { noise3 } from "../kit/figur/random.ts";
import type { Net } from "../kit/figur/mesh.ts";

export type Crease = readonly [a0: number, b0: number, a1: number, b1: number, /** halbe Breite des Rückens */ width: number, high: number, /** Bauch der Linie */ bow?: number];
/** Runder Rücken mit engem Tal zu beiden Seiten */
const back = (d: number): number => Math.exp(-d * d) - 0.42 * Math.exp(-(((d - 1.75) / 0.62) ** 2));
/** Summe aller Falten an einer Stelle. `round`: Umfang, wenn der Stoff rundum läuft. Am Zugpunkt schmal, zum Ende breit und flach. */
export function creased(list: readonly Crease[], round = 0): (a: number, b: number) => number {
  return (a, b) => list.reduce((sum, [a0, b0, a1, b1, width, high, bow = 0]) => {
    let da = a - a0; if (round) da -= Math.round((da - (a1 - a0) / 2) / round) * round;
    const x = a1 - a0, y = b1 - b0, long = Math.hypot(x, y), t = (da * x + (b - b0) * y) / long ** 2, off = (da * y - (b - b0) * x) / long - bow * Math.sin(Math.PI * clamp(t));
    if (t < -0.25 || t > 1.2) return sum;
    const w = width * mix(0.62, 1.35, clamp(t));
    return sum + high * smooth(-0.16, 0.14, t) * smooth(1.12, 0.45, t) * back(Math.abs(off) / w);
  }, 0);
}
/** Naht: schmale Rinne, daneben hebt sich der Stoff ein wenig */
export const seam = (d: number, deep = 0.0011, width = 0.0014): number => -deep * Math.exp(-((d / width) ** 2)) + deep * 0.5 * Math.exp(-(((Math.abs(d) - width * 2.4) / (width * 1.3)) ** 2));
/** Leise Unruhe schweren Stoffs */
export const slub = (p: Vector3, size = 0.0011, fine = 26, shift = 0): number => size * noise3(p.x * fine + shift, p.y * fine * 0.8, p.z * fine);
/** Raster mit eigenen Abständen: `marks` nennt die Stellen, an denen Punkte sitzen, dazwischen gleichmäßig */
export const spaced = (marks: readonly number[]) => (t: number): number => { const k = clamp(t) * (marks.length - 1), i = Math.min(marks.length - 2, Math.floor(k)); return mix(marks[i]!, marks[i + 1]!, k - i); };

type Band = { steps: number; across: number; width: (t: number) => number; thick: number; /** Wölbung zur Mitte */ dome?: number; /** Rinnen entlang beider Kanten, Abstand vom Rand */ stitched?: number; ends?: boolean };
/** Flaches Band entlang einer Kurve. `out`: wohin die Außenseite zeigt */
export function ribbon(net: Net, path: (t: number) => Vector3, out: (t: number) => Vector3, { steps, across, width, thick, dome = 0, stitched = 0, ends = true }: Band): void {
  const e = 0.4 / steps;
  net.cloth(across, steps, (u, v) => {
    const c = path(v), along = path(Math.min(1, v + e)).sub(path(Math.max(0, v - e))).normalize(), n = out(v).clone(), side = along.cross(n).normalize(), up = side.clone().cross(path(Math.min(1, v + e)).sub(path(Math.max(0, v - e))).normalize()).normalize();
    if (up.dot(n) < 0) up.negate();
    const w = width(v), x = (u - 0.5) * w, edge = w / 2 - Math.abs(x);
    return c.addScaledVector(side, x).addScaledVector(up, dome * (1 - (2 * u - 1) ** 2) + (stitched ? seam(edge - stitched, 0.0006, 0.0011) : 0));
  }, { thick, open: ends ? "ous" : "s" });
}
/** Punkt zwischen Stützstellen im Raum, weich */
export function curve(points: readonly (readonly [number, number, number])[]): (t: number) => Vector3 {
  const last = points.length - 1;
  return (t) => {
    const k = clamp(t) * last, i = Math.min(last - 1, Math.floor(k)), s = k - i, get = (j: number) => points[clamp(j, 0, last)]!, [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)] as const;
    const one = (n: 0 | 1 | 2) => 0.5 * (2 * p1[n] + (p2[n] - p0[n]) * s + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * s * s + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * s ** 3);
    return v3(one(0), one(1), one(2));
  };
}
