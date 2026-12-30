// Schlamm: grau, glatt, zäh. Oberfläche im Becken, Läufer an Rohr und Wand, Lachen am Boden. Er leuchtet nicht.
import type { BufferGeometry } from "three";
import { noise, paint } from "../kit/paint.ts";
import type { MaterialName } from "../../src/materials/names.ts";
import { field } from "./block.ts";
import { INNER } from "./levels.ts";

export const MUD: MaterialName = "stahl-blank";
/** Nasser Schlamm: dunkelgrau mit weichem Glanz, an Flecken trocknet die Haut stumpf an */
export function muddy(g: BufferGeometry, tone = -0.9): BufferGeometry {
  paint(g, { tone, dirt: 0.12, wear: 0 });
  paint(g, { tone: tone + 0.2, dirt: 0.4, where: ([x, y, z]) => noise(x * 7, y * 7, z * 7, 11) * 1.6 - 0.8 });
  g.userData.painted = true;
  return g;
}

const bump = (d: number, r: number) => Math.exp(-((d / r) ** 2));
/** Blasen auf der Haut: Ort, Radius, 1 rund oder −1 geplatzt */
const BUBBLES: readonly [x: number, z: number, r: number, way: number][] = [[-0.52, 0.1, 0.03, 1], [-0.45, 0.16, 0.017, 1], [-0.12, -0.2, 0.036, -1], [0.55, -0.08, 0.026, 1], [0.6, 0.02, 0.015, 1], [0.02, 0.19, 0.022, -1], [-0.66, -0.17, 0.02, 1]];
const blister = (d: number, r: number, way: number) => (way > 0 ? 0.5 * r * Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) : 0.006 * bump(d - r, r * 0.3) - 0.006 * bump(d, r * 0.7));

/** Etwas Eckiges liegt darunter und hebt die Haut an, schräg zum Becken */
function buried(x: number, z: number): number {
  const a = 0.35, u = Math.cos(a) * (x - 0.2) + Math.sin(a) * (z + 0.05), v = -Math.sin(a) * (x - 0.2) + Math.cos(a) * (z + 0.05), edge = Math.min(0.17 - Math.abs(u), 0.12 - Math.abs(v));
  return 0.013 / (1 + Math.exp(-edge / 0.012));
}
/** Höhe der Haut über ihrem Pegel */
export function skin(x: number, z: number): number {
  const wall = Math.min(INNER[0] - Math.abs(x), INNER[1] - Math.abs(z)), far = Math.hypot(x + 0.3, (z - 0.05) * 1.3);
  const slow = (noise(x * 3.1, 0, z * 4.3, 5) - 0.5) * 0.013, fold = 0.0032 * Math.sin(far * 46 + 3 * noise(x * 4, 1, z * 4, 6)) * bump(far, 0.3);
  return slow + fold + 0.006 * bump(Math.max(0, wall), 0.034) + buried(x, z) + BUBBLES.reduce((h, [a, b, r, way]) => h + blister(Math.hypot(x - a, z - b), r, way), 0);
}
export const surface = (): BufferGeometry => muddy(field([-INNER[0] - 0.012, INNER[0] + 0.012], [-INNER[1] - 0.012, INNER[1] + 0.012], 0.021, skin));

/** Läufer: `at` quer, halbe Breite und Länge. Oben breit und flach, unten eine dicke Nase. */
export type Run = readonly [at: number, wide: number, long: number];
const run = ([at, wide, long]: Run, u: number, v: number, seed: number): number => {
  const t = v / long, sway = (noise(v * 14, seed, at * 5, 13) - 0.5) * wide * 1.1, w = wide * (0.62 + 0.75 * Math.exp(-v / (wide * 1.6)) + 0.5 * Math.max(0, t - 0.55) * (noise(v * 30, seed, 0, 14) + 0.6)), across = 1 - ((u - at - sway) / w) ** 2, end = Math.min(1, (long - v) / (w * 0.9), (v + 0.002) / (w * 0.8));
  return Math.min(across, end) * (0.45 + 0.75 * t * t);
};
/** Dicke mehrerer Läufer an einer Stelle, `v` ist der Weg nach unten. `high` ist die Dicke der Nase */
export const running = (runs: readonly Run[], u: number, v: number, high: number): number => { const t = Math.max(...runs.map((r, i) => run(r, u, v, i))); return t > 0 ? high * Math.sqrt(Math.min(1.2, t)) : t * high; };
/** Lache mit rundem Rand: `inside` fällt vom Kern (1) bis zum Rand (0) */
export const pooled = (inside: number, high: number): number => (inside > 0 ? high * Math.min(1, Math.sqrt(inside * 2.2)) : inside * high * 2);
