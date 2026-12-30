// Mauerwerk des Beckens: Blöcke auf einer Schwelle, hinten hoch, vorn niedrig. Innen steht an jedem Pegel ein Kalkrand mit dunklem Saum darunter.
import type { BufferGeometry } from "three";
import { noise, paint } from "../kit/paint.ts";
import { merge, type V3 } from "../kit/solid.ts";
import { block } from "./block.ts";
import { BACK, FRONT, GROUND, HALF, inside, LEVELS, WALL } from "./levels.ts";

const [X, Z] = HALF, SILL = 0.09;
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Behauen: flache Beulen, oben bestoßen */
const hewn = (seed: number, top: number) => ([x, y, z]: V3): V3 => {
  const n = (k: number, f: number) => noise(x * f, y * f, z * f, seed + k) - 0.5, chip = smooth(top - 0.03, top, y) * Math.max(0, noise(x * 13, 0, z * 13, seed + 9) - 0.62) * 0.05;
  return [x + n(0, 6) * 0.006, y - chip + n(1, 9) * 0.003, z + n(2, 6) * 0.006 + n(3, 24) * 0.0025];
};
const near = (h: number, at: number, wide: number) => Math.exp(-(((h - at) / wide) ** 2));

/** Innen: unter dem höchsten Pegel nass und dunkel, je Pegel ein heller Rand */
function rings(g: BufferGeometry) {
  const height = ([x, y, z]: V3) => y + (noise(x * 5, 0, z * 5, 3) - 0.5) * 0.022, wet = (p: V3) => (inside(p) ? 1 : 0);
  paint(g, { tone: -0.72, where: (p) => wet(p) * smooth(LEVELS[0] + 0.03, LEVELS[0], height(p)) });
  paint(g, { tone: -1, where: (p) => wet(p) * Math.max(...LEVELS.map((l) => near(height(p), l - 0.022, 0.018))) });
  paint(g, { dirt: 0.8, where: (p) => wet(p) * Math.max(...LEVELS.map((l) => near(height(p), l + 0.008, 0.0085))) * (0.3 + 1.05 * noise(p[0] * 9, p[1] * 5, p[2] * 9, 4)) });
}
function dressed(g: BufferGeometry, tone: number, seed: number): BufferGeometry {
  paint(g, { tone });
  paint(g, { tone: tone + 0.2, where: ([x, y, z]) => noise(x * 4, y * 4, z * 4, seed) - 0.4 });
  // Rand: von Händen und Eimern blank, außen läuft es dunkel herunter
  paint(g, { wear: 0.42, tone: tone + 0.1, where: ([x, y, z], n) => (n[1] > 0.35 && y > 0.4 ? 0.6 + noise(x * 5, y * 5, z * 5, seed + 1) * 0.5 : 0) });
  paint(g, { tone: -0.9, where: ([x, y, z], n) => (inside([x, y, z]) || n[1] > 0.35 ? 0 : smooth(0.35, 0.75, noise(x * 8, y * 0.9, z * 8, seed + 2)) * (1 - Math.max(0, n[1])) * 0.8) });
  paint(g, { tone: -0.95, where: ([, y]) => smooth(0.13, 0.02, y) });
  rings(g);
  g.userData.painted = true;
  return g;
}

/** Block einer Längswand */
function course(x0: number, x1: number, back: boolean, seed: number, tone: number): BufferGeometry {
  const high = back ? BACK : FRONT, lo: V3 = [x0, SILL - 0.004, back ? -Z : Z - WALL], hi: V3 = [x1, high, back ? -Z + WALL : Z], spec = { r: 0.011, shape: hewn(seed, high) };
  if (!back) return dressed(block(lo, hi, { ...spec, cell: [0.055, 0.04, 0.04], skip: ["-y"] }), tone, seed);
  // Die Rückseite sieht keine Kamera: dort genügt ein grobes Netz
  const fine = block(lo, hi, { ...spec, cell: [0.045, 0.0125, 0.04], skip: ["-y", "-z", "-x", "+x"] }), rough = block(lo, hi, { ...spec, cell: [0.2, 0.2, 0.04], skip: ["-y", "+z", "+y"] });
  return merge(dressed(fine, tone, seed), dressed(rough, tone, seed));
}
/** Oberkante der Wangen je Tiefe */
export const brim = (z: number): number => FRONT + (BACK - FRONT) * smooth(Z - WALL, -Z + WALL * 1.4, z);
/** Boden innen, etwas uneben */
export const bed = (x: number, z: number): number => GROUND + (noise(x * 7, 0, z * 7, 9) - 0.5) * 0.006;
/** Wange: läuft in einem Schwung vom hohen Rand hinten zum niedrigen vorn */
function cheek(side: 1 | -1, seed: number): BufferGeometry {
  // Unter dem Kalkrand laufen die Reihen des Netzes waagerecht, sonst zerfällt er in Striche. Erst darüber folgen sie dem Schwung.
  const flat = LEVELS[0] + 0.03, bend = (y: number, z: number) => (y > flat ? flat + ((y - flat) * (brim(z) - flat)) / (BACK - flat) : y), rough = hewn(seed, 9);
  const x: readonly [number, number] = side > 0 ? [X - WALL, X] : [-X, -X + WALL];
  return dressed(block([x[0], SILL - 0.004, -Z + WALL - 0.004], [x[1], BACK, Z - WALL + 0.004], { cell: [0.04, 0.0125, 0.048], r: 0.011, skip: ["-y", "-z", "+z"], shape: (p) => { const q = rough(p); return [q[0], bend(q[1], p[2]), q[2]]; } }), -0.42, seed);
}

/** Mauer, Schwelle und Boden. Der Boden liegt tiefer als der Rand der Schwelle und hat innen eine Senke zum Abfluss. */
export function masonry(): BufferGeometry[] {
  const walls = [course(-X, -0.3, true, 1, -0.4), course(-0.3, 0.36, true, 2, -0.55), course(0.36, X, true, 3, -0.35), course(-X, -0.22, false, 4, -0.5), course(-0.22, 0.5, false, 5, -0.35), course(0.5, X, false, 6, -0.6)];
  const sill = dressed(block([-X - 0.014, -0.004, -Z - 0.014], [X + 0.014, SILL, Z + 0.014], { cell: [0.12, 0.05, 0.12], r: 0.01, skip: ["-y", "+y"], shape: hewn(8, SILL) }), -0.6, 8);
  const ledge = [[-X - 0.014, X + 0.014, Z - WALL, Z + 0.014], [-X - 0.014, X + 0.014, -Z - 0.014, -Z + WALL], [-X - 0.014, -X + WALL, -Z, Z], [X - WALL, X + 0.014, -Z, Z]].map(([a, b, c, d], i) => dressed(block([a, SILL - 0.02, c], [b, SILL, d], { cell: [0.2, 0.05, 0.2], r: 0.006, skip: ["-y", "-x", "+x", "-z", "+z"], shape: hewn(8, SILL) }), -0.6, 20 + i));
  const floor = dressed(block([-X + WALL - 0.02, 0, -Z + WALL - 0.02], [X - WALL + 0.02, GROUND, Z - WALL + 0.02], { cell: [0.06, 0.04, 0.06], r: 0.004, skip: ["-y", "-x", "+x", "-z", "+z"], shape: ([x, y, z]) => [x, y + bed(x, z) - GROUND, z] }), -0.7, 9);
  return [...walls, cheek(-1, 11), cheek(1, 12), sill, ...ledge, floor];
}
