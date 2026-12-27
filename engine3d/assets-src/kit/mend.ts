// Zerbrochen und wieder geklebt: zerlegt eine Fläche in Scherben und legt Leimnähte dazwischen. Für Scheiben, Krüge, alles Geklebte.
// Einbinden: import { bead, inset, shatter } from "../kit/mend.ts" (kein Teil von `kit`, wie stores.ts).
import type { BufferGeometry } from "three";
import { finish, type V2, type V3 } from "./solid.ts";
import type { Kit } from "./types.ts";

export type Crack = readonly [V2, V2];
export type Broken = { /** Umrisse gegen den Uhrzeigersinn, alle konvex */ shards: V2[][]; /** Jede Naht genau einmal */ cracks: Crack[] };
type Split = { sides: [V2[], V2[]]; crack: Crack };

export const areaOf = (p: readonly V2[]): number => p.reduce((sum, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return sum + (x * v - u * y) / 2; }, 0);
export const middleOf = (p: readonly V2[]): V2 => {
  const a = areaOf(p) * 6, sum = p.reduce(([sx, sy], [x, y], i) => { const [u, v] = p[(i + 1) % p.length], c = x * v - u * y; return [sx + (x + u) * c, sy + (y + v) * c]; }, [0, 0]);
  return [sum[0] / a, sum[1] / a];
};
/** Teilt an der Geraden durch `at` in Richtung `turn` (Bogenmaß) */
function split(p: readonly V2[], [ax, ay]: V2, turn: number): Split | undefined {
  const nx = -Math.sin(turn), ny = Math.cos(turn), side = ([x, y]: V2) => (x - ax) * nx + (y - ay) * ny, sides: [V2[], V2[]] = [[], []], cut: V2[] = [];
  for (const [i, a] of p.entries()) {
    const b = p[(i + 1) % p.length], da = side(a), db = side(b);
    sides[da >= 0 ? 0 : 1].push(a);
    if (da >= 0 === db >= 0) continue;
    const t = da / (da - db), q: V2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    sides[0].push(q); sides[1].push(q); cut.push(q);
  }
  return cut.length === 2 ? { sides, crack: [cut[0], cut[1]] } : undefined;
}
/** Richtung, in der die Scherbe am längsten ist */
function longest(p: readonly V2[]): number {
  const [mx, my] = middleOf(p); let xx = 0, yy = 0, xy = 0;
  for (const [x, y] of p) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
  return Math.atan2(2 * xy, xx - yy) / 2;
}
export type Shatter = { random: () => number; count: number; /** Hier traf der Stoß: Sprünge laufen durch diesen Punkt */ hit?: V2; rays?: number };
/** Erst Sprünge durch den Einschlag, dann bricht jeweils das größte Stück quer. So entstehen spitze Scherben und Nähte, die aneinander enden. */
export function shatter(outline: readonly V2[], { random, count, hit, rays = 3 }: Shatter): Broken {
  let shards: V2[][] = [[...outline]]; const cracks: Crack[] = [];
  const first = random() * Math.PI;
  if (hit) for (let i = 0; i < rays; i++) shards = shards.flatMap((s) => { const done = split(s, hit, first + ((i + (random() - 0.5) * 0.12) * Math.PI) / rays); if (!done || done.sides.some((q) => areaOf(q) < areaOf(outline) * 0.004)) return [s]; cracks.push(done.crack); return done.sides; });
  for (let tries = 0; shards.length < count && tries < count * 8; tries++) {
    const i = shards.reduce((best, s, k) => (areaOf(s) > areaOf(shards[best]) ? k : best), 0), big = shards[i], [x, y] = middleOf(big), r = Math.sqrt(areaOf(big));
    const done = split(big, [x + (random() - 0.5) * r * 0.5, y + (random() - 0.5) * r * 0.5], longest(big) + Math.PI / 2 + (random() - 0.5) * 1.5);
    if (done && done.sides.every((s) => areaOf(s) > areaOf(big) * 0.2)) { shards.splice(i, 1, ...done.sides); cracks.push(done.crack); }
  }
  return { shards, cracks };
}
/** Scherbe etwas kleiner, damit zwischen zweien der Leim Platz hat */
export const inset = (p: readonly V2[], by: number): V2[] => { const [mx, my] = middleOf(p); return p.map(([x, y]) => { const d = Math.hypot(x - mx, y - my), k = Math.max(0.2, 1 - by / d); return [mx + (x - mx) * k, my + (y - my) * k]; }); };

export type Bead = { /** halbe Breite in m */ r: number; /** Höhe über und unter der Fläche, Anteil von `r` */ high?: number; low?: number; normal?: V3; step?: number; /** wie ungleich dick, 0 bis 1 */ uneven?: number; seed?: number; sides?: number };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** Zwischenpunkte, höchstens etwa `step` auseinander */
function denser(line: readonly V3[], step: number): V3[] {
  const path = line.slice(1).flatMap((b, i) => { const a = line[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step)); return Array.from({ length: n }, (_, k): V3 => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n]); });
  return [...path, line[line.length - 1]];
}
/** Dicke und Versatz des Wulsts an einem Punkt: mal dünn gezogen, mal ein Tropfen */
function swell({ noise }: Kit, [x, y, z]: V3, r: number, uneven: number, seed: number): { size: number; off: number } {
  const thick = noise(x * 9 + seed, y * 9, z * 9 + seed * 3), drop = Math.max(0, noise(x * 21, y * 21 + seed, z * 21) - 0.68) * 2.4;
  return { size: r * (1 + uneven * (thick * 1.6 - 0.8) + uneven * drop), off: r * 0.5 * uneven * (noise(x * 6, y * 6 + seed, z * 6 + 4) - 0.5) };
}
/** Dreiecke zwischen den Ringen und die beiden Enden, von außen gegen den Uhrzeigersinn */
function skinOf(rings: number, sides: number): number[] {
  const index: number[] = [], end = (rings - 1) * sides;
  for (let i = 1; i < rings; i++) for (let k = 0; k < sides; k++) { const at = i * sides + k, next = i * sides + ((k + 1) % sides); index.push(at - sides, next, at, at - sides, next - sides, next); }
  for (let k = 1; k < sides - 1; k++) index.push(0, k + 1, k, end, end + k, end + k + 1);
  return index;
}
const REST = { high: 0.8, low: 0.8, normal: [0, 0, 1] as V3, step: 0.05, uneven: 0.6, seed: 0, sides: 6 };
/** Wulst aus Leim entlang einer Linie: ungleich dick, mit Tropfen, an den Enden dünner. Liegt auf der Fläche mit der Normalen `normal`. */
export function bead(kit: Kit, line: readonly V3[], options: Bead): BufferGeometry {
  const { r, high, low, normal, step, uneven, seed, sides } = { ...REST, ...options }, path = denser(line, step), last = path.length - 1, points: number[] = [];
  for (const [i, p] of path.entries()) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(last, i + 1)], side = unit(cross(normal, [b[0] - a[0], b[1] - a[1], b[2] - a[2]])), { size, off } = swell(kit, p, r, uneven, seed), end = i % last ? 1 : 0.6;
    for (let k = 0; k < sides; k++) { const t = (k / sides) * Math.PI * 2, u = Math.cos(t) * size * end + off, v = Math.sin(t) * size * end * (Math.sin(t) > 0 ? high : low); points.push(...p.map((q, n) => q + side[n] * u + normal[n] * v)); }
  }
  return finish({ points, index: skinOf(path.length, sides) }, { crease: 70 });
}
/** Schraubzwinge: hält, bis der Leim trocken ist. Maul nach +X offen, `gap` weit, Mitte des Mauls im Ursprung, die Spindel kommt von unten. */
export function clamp(kit: Kit, gap = 0.07, deep = 0.09): { iron: BufferGeometry; wood: BufferGeometry } {
  const h = gap / 2, t = 0.016, bow = kit.extrude([[-deep, -h - t], [0.012, -h - t], [0.012, -h - 0.002], [-deep + t, -h - 0.002], [-deep + t, h], [0.012, h], [0.012, h + t], [-deep, h + t]], { depth: 0.014, bevel: 0.003, segments: 1, rim: 0 });
  const rod = kit.lathe([[0, 0], [0.006, 0], [0.006, gap * 1.35], [0.014, gap * 1.36], [0.014, gap * 1.36 + 0.007], [0, gap * 1.36 + 0.008]], { segments: 10, bevel: 0 });
  const grip = kit.lathe([[0, 0], [0.009, 0.004], [0.013, 0.03], [0.011, 0.062], [0.007, 0.074], [0, 0.074]], { segments: 12, bevel: 0 });
  return { iron: kit.merge(kit.place(bow, { at: [0, 0, -0.007] }), kit.place(rod, { at: [0, -h - gap * 0.62, 0] })), wood: kit.place(grip, { at: [0, -h - gap * 0.62 - 0.07, 0] }) };
}
