// Die Schneedecke auf dem Pflaster, als reine Rechnung ohne three: an den Mauern geschlossen, in der Gasse festgetreten bis auf die Steine.
// Darin Fußspuren und die Doppelspur eines Karrens, beide führen zum Tor. Meter im Raum wie in tore-huelle/plan.ts, 0 ist der Boden.
import type { V2 } from "../kit/index.ts";
import { AXIS, GUTTER, PUDDLES } from "../tore-huelle/plan.ts";
import { clamp, ease, type Noise, offLane } from "./heights.ts";

/** So hoch (m) liegt der Schnee höchstens, wo jemand geht: Füße versinken darin nicht sichtbar. */
export const TROD = 0.016;
/** Karrenspur: halbe Spurweite und halbe Breite eines Rads. Sie kommt gerade aus dem Tor und biegt nach rechts. */
export const CART = { half: 0.62, tyre: 0.055 } as const;
export const cartAt = (z: number): number => AXIS + 0.05 + 0.042 * Math.max(0, z - 1.6) ** 1.75;

/** Wege, auf denen einzelne Abdrücke stehen: Stützpunkte im Grundriss */
const TRAILS: readonly (readonly V2[])[] = [
  [[4.1, 10.4], [4.0, 7.4], [4.6, 4.2], [4.35, 2.1]],
  [[4.7, 1.9], [5.6, 2.2], [6.35, 1.0]],
  [[7.5, 10.4], [7.05, 7.6], [6.75, 5], [6.9, 2.6], [6.85, 0.8]],
  [[7.4, 2.4], [8.9, 3.0], [10.3, 2.2], [11.2, 1.3]],
  [[9.9, 10.4], [9.3, 7.6], [8.0, 5.6], [7.35, 3.2]],
];
/** Schrittlänge, Abstand der Füße von der Mitte, halbe Breite und halbe Länge einer Sohle */
const STEP = 0.4, STANCE = 0.09, SOLE = [0.055, 0.145] as const;
type Print = { readonly x: number; readonly z: number; readonly dx: number; readonly dz: number };
/** Alle Abdrücke, links und rechts im Wechsel */
export const PRINTS: readonly Print[] = TRAILS.flatMap((trail, t) => {
  const out: Print[] = []; let rest = 0.1 * t, n = t;
  for (let i = 1; i < trail.length; i++) {
    const [a, b] = [trail[i - 1]!, trail[i]!], long = Math.hypot(b[0] - a[0], b[1] - a[1]), [dx, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    for (; rest < long; rest += STEP * (0.93 + 0.14 * ((n * 7) % 5) / 4)) { const side = n++ % 2 ? STANCE : -STANCE; out.push({ x: a[0] + dx * rest - dz * side, z: a[1] + dz * rest + dx * side, dx, dz }); }
    rest -= long;
  }
  return out;
});
/** Abdrücke nach Feldern von einem halben Meter, sonst dauert jede Ecke des Netzes lang. */
const CELL = 0.5, cells = new Map<string, Print[]>();
for (const p of PRINTS) for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) { const key = `${Math.floor(p.x / CELL) + i},${Math.floor(p.z / CELL) + k}`; cells.set(key, [...(cells.get(key) ?? []), p]); }
/** Wie tief der Fuß eindrückt, 0 bis 1, und der Wulst rundherum */
function printAt(x: number, z: number): { sunk: number; rim: number } {
  let least = 9;
  for (const p of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) { const [u, v] = [(x - p.x) * p.dx + (z - p.z) * p.dz, (z - p.z) * p.dx - (x - p.x) * p.dz]; least = Math.min(least, Math.hypot(u / SOLE[1], v / (SOLE[0] * (u > 0 ? 1.12 : 0.88)))); }
  return { sunk: 1 - ease(0.75, 1.15, least), rim: ease(0.95, 1.25, least) * (1 - ease(1.25, 1.9, least)) };
}

/** Abstand zu allem, was betreten wird: die Gasse und der Weg, der nach vorn aus dem Bild führt. Sein Rand ist ausgetreten, nicht gerade. */
function offTrod(x: number, z: number, noise: Noise): number {
  const wander = 1.5 * (noise(x * 0.5, 2, z * 0.7, 6) - 0.5), way = Math.max(0, Math.abs(x - 7.6 - 0.12 * (z - 7)) - 2.7, 5.2 - z);
  return Math.max(0, Math.min(offLane(x, z) + 0.5 * wander + 0.05, way + wander));
}

/** Höhe der Decke. Unter den Kuppen der Steine liegt sie nur in den Fugen. */
export function coverAt(x: number, z: number, noise: Noise): number {
  const away = offTrod(x, z, noise), blown = noise(x * 0.55, 3, z * 0.9, 5), fine = noise(x * 2.6, 8, z * 4.2, 4) - 0.5;
  // Zum Tor hin und auf dem Weg dorthin treten alle dieselben Steine frei.
  const path = Math.exp(-(((x - AXIS - 0.1) / (0.85 + 0.09 * z)) ** 2)), open = -0.008 + 0.034 * (blown - 0.5) + 0.02 * fine - 0.008 * path;
  const side = 0.03 + 0.03 * blown + 0.05 * (1 - ease(0, 1.6, Math.min(x, 14 - x))), closed = ease(0.05, 1.3 + 0.8 * blown, away + 0.5 * fine);
  const { sunk, rim } = printAt(x, z), off = Math.abs(Math.abs(x - cartAt(z)) - CART.half), rut = 1 - ease(CART.tyre * 0.8, CART.tyre * 1.5, off), wall = ease(CART.tyre * 1.3, CART.tyre * 1.9, off) * (1 - ease(CART.tyre * 1.9, CART.tyre * 3.4, off));
  const lies = Math.min(open, TROD - 0.008) * (1 - closed) + side * closed, pressed = lies - (0.012 + 0.45 * Math.max(0, lies)) * Math.max(sunk, 0.9 * rut) + 0.006 * Math.max(rim, wall) * clamp((lies + 0.012) / 0.02);
  const pool = Math.min(...PUDDLES.map(([px, pz, rx, rz]) => Math.hypot((x - px) / rx, (z - pz) / rz))), bare = 1 - ease(0.7, 1.25, pool + 0.5 * fine);
  const rough = pressed + 0.004 * (noise(x * 11, z * 11, 4, 3) - 0.5);
  // An der Rinne bricht er ab, dort läuft das Rad.
  const kept = ease(GUTTER.front, GUTTER.front + 0.16, z);
  return ((offLane(x, z) > 0 ? rough : Math.min(TROD, rough)) * (1 - bare) - 0.035 * bare) * kept - 0.05 * (1 - kept);
}
