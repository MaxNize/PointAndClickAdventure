// Stein des Brunnens: Becken aus zwölf Blöcken mit vertieften Feldern, Baluster, Schale als Muschel, Sockel des Putto.
// Kalk (B) sitzt nur dort, wo Wasser hinkommt. Maße: Becken r 1,00 m, Rand 48 cm hoch, Schale r 27 cm auf 97 cm.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { noise } from "../kit/paint.ts";

export const WATER = { pool: 0.425, poolRadius: 0.865, dish: 0.952, dishRadius: 0.232 };
export const FEET = 0.985;
/** Winkel um Y, 0 zeigt zur Halle (+Z). */
export type Bow = { angle: number; reach: number };
const BLOCKS = 12;
const clamp = (v: number) => Math.min(1, Math.max(0, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Drehkörper mit eigenen Winkeln: `shape` verschiebt jeden Punkt des Profils je Winkel. Geschlossener Ring oder bis zur Achse. */
function swept(profile: readonly V2[], angles: readonly number[], shape: (r: number, y: number, a: number) => V2, closed: boolean, crease = 40): BufferGeometry {
  const points: number[] = [], index: number[] = [], n = profile.length, rows = closed ? n : n - 1;
  for (const a of angles) for (const [r, y] of profile) { const [q, h] = shape(r, y, a); points.push(Math.sin(a) * q, h, Math.cos(a) * q); }
  angles.forEach((_, i) => { const next = (i + 1) % angles.length; for (let j = 0; j < rows; j++) { const k = (j + 1) % n, p = [i * n + j, next * n + j, next * n + k, i * n + k]; index.push(p[0], p[1], p[2], p[0], p[2], p[3]); } });
  return finish({ points, index }, { crease });
}

/** Außen gelesen von unten nach oben, dann über den Rand nach innen. */
const WALL: V2[] = [
  [0.985, 0], [0.985, 0.052], [0.976, 0.061], [0.95, 0.066], [0.93, 0.086], // Sockelplatte mit Kehle
  [0.922, 0.112], [0.919, 0.13], [0.908, 0.322], [0.908, 0.34], // Wand mit Feldern
  [0.922, 0.362], [0.966, 0.386], [0.974, 0.402], [0.991, 0.408], [1, 0.42], [1, 0.462], [0.991, 0.475], [0.976, 0.48], // Rand
  [0.892, 0.48], [0.874, 0.47], [0.868, 0.43], [0.864, 0.38], [0.81, 0.12],
];
export function basin(kit: Kit): BufferGeometry[] {
  // Je Block acht Schnitte: Fuge, Rand des Feldes, Feld
  const step = (Math.PI * 2) / BLOCKS, cuts = [0, 0.017, 0.115, 0.15, 0.38, 0.62, 0.85, 0.885, 0.983], angles = Array.from({ length: BLOCKS }, (_, b) => cuts.map((c) => (b + 0.5 + c) * step)).flat();
  const wall = swept(WALL, angles, (r, y, a) => {
    const turn = a / step - 0.5, block = Math.floor(turn + 1e-6), t = turn - block, joint = Math.min(t, 1 - t), out = r > 0.87;
    const field = out && y > 0.12 && y < 0.33 ? smooth(0.11, 0.146, joint) * 0.014 : 0;
    const groove = out ? (1 - smooth(0.003, 0.016, joint)) * (y > 0.4 ? 0.0045 : 0.008) : 0, seat = 1 - ((block * 7) % 5) * 0.0011;
    // Bestoßene Kante an drei Stellen, sonst nur leichte Unruhe des Meißels
    const chip = [[0.62, 0.46], [2.9, 0.47], [4.75, 0.05]].reduce((sum, [at, h]) => sum + 0.018 * clamp(1 - Math.hypot((a % 6.283 - at) * 1.0, (y - h) * 1.6) / 0.06), 0);
    const rough = out ? (noise(Math.sin(a) * 7, y * 9, Math.cos(a) * 7, 3) - 0.5) * 0.003 : 0;
    return [r * (out ? seat : 1) - field - groove - chip + rough, y - (out && y > 0.44 ? groove * 0.8 + chip * 0.7 : 0)];
  }, false);
  kit.paint(kit.paintWear(wall, { amount: 0.7, dirt: 0 }), { tone: -0.12 });
  // Kalkrand: innen am Wasserspiegel dick, auf der Krone nur Spritzer, außen ein paar Läufer
  kit.paint(wall, { dirt: 1, where: ([x, y, z]) => (Math.hypot(x, z) < 0.885 && y > 0.2 ? 1 - Math.max(0, y - 0.445) * 22 - Math.max(0, 0.405 - y) * 9 : 0) });
  const floor = kit.paint(kit.paintWear(kit.lathe([[0, 0.09], [0.82, 0.09], [0.82, 0.125], [0, 0.1]], { segments: 30, bevel: 0 }), { amount: 0, dirt: 0 }), { tone: -0.35, dirt: 0.12 });
  return [wall, floor];
}

const STEM: V2[] = [
  [0.19, 0.1], [0.19, 0.15], [0.176, 0.166], [0.144, 0.178], [0.156, 0.216], [0.146, 0.25], [0.112, 0.27],
  [0.098, 0.3], [0.101, 0.345], [0.107, 0.42], [0.094, 0.53], [0.075, 0.62], [0.06, 0.69], [0.053, 0.735], // Baluster
  [0.056, 0.75], [0.077, 0.756], [0.077, 0.776], [0.056, 0.784], [0.054, 0.797], [0.064, 0.812],
];
export function stem(kit: Kit): BufferGeometry {
  const n = 48, g = swept(STEM, Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2), (r, y, a) => {
    // Zwölf Blattrippen, unten breit, oben laufen sie aus
    const flute = smooth(0.29, 0.33, y) * (1 - smooth(0.66, 0.73, y));
    return [r * (1 - flute * 0.085 * (1 - Math.abs(Math.sin(a * 6)) ** 0.75)), y];
  }, false, 38);
  kit.paint(kit.paintWear(g, { amount: 0.7, dirt: 0 }), { tone: 0 });
  // Kalk am Wasserspiegel und als Läufer unter der Schale
  return kit.paint(g, { dirt: 0.95, where: ([x, y, z]) => Math.max(1 - Math.abs(y - WATER.pool + 0.01) * 15, (0.32 + 0.68 * noise(Math.atan2(x, z) * 5, 0.4, 1, 8)) * smooth(0.42, 0.8, y) * 0.45) });
}

const DISH: V2[] = [
  [0.05, 0.8], [0.09, 0.812], [0.14, 0.837], [0.19, 0.87], [0.23, 0.911], [0.256, 0.95], [0.272, 0.97],
  [0.264, 0.98], [0.244, 0.972], [0.236, 0.952], [0.2, 0.91], [0.1, 0.885],
];
export function dish(kit: Kit): BufferGeometry {
  const ribs = 18, n = ribs * 5, g = swept(DISH, Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2), (r, y, a) => {
    // Muschel: runde Rippen außen, am Rand Bögen. Nach innen laufen sie flach aus
    const wave = Math.abs(Math.sin((a * ribs) / 2)) - 0.6, inner = y > 0.88 && r < 0.2 ? 0 : 1, depth = smooth(0.07, 0.17, r) * inner;
    return [r + wave * depth * (y > 0.94 ? 0.012 : 0.02), y + (y > 0.955 ? wave * 0.008 : -wave * depth * 0.006)];
  }, false, 44);
  kit.paint(kit.paintWear(g, { amount: 0.8, dirt: 0 }), { tone: 0.05 });
  return kit.paint(g, { dirt: 1, where: ([x, y, z]) => { const r = Math.hypot(x, z), run = noise(Math.atan2(x, z) * 6, 0.7, 2, 4); return y > 0.93 && r < 0.262 ? 1 - Math.max(0, y - 0.962) * 40 : smooth(0.86, 0.985, y) * smooth(0.45, 0.8, run) * 0.8; } });
}

/** Felsbrocken in der Schale, auf dem er steht. Oberkante FEET. */
export function rock(kit: Kit): BufferGeometry {
  const g = kit.deform(kit.refine(kit.lathe([[0, 0.87], [0.15, 0.87], [0.142, 0.93], [0.128, 0.968], [0.1, FEET - 0.002], [0, FEET]], { segments: 16, bevel: 0 }), 0.05), (p) => {
    const low = clamp((FEET - p.y) * 18), k = 1 + (noise(p.x * 14, p.y * 14, p.z * 14, 5) - 0.5) * 0.34 * low;
    p.x *= k; p.z = p.z * k * 1.06 - 0.016;
  });
  return kit.paint(kit.paint(kit.paintWear(g, { amount: 0.6, dirt: 0 }), { tone: -0.1 }), { dirt: 1, where: (p) => 1 - Math.abs(p[1] - 0.952) * 45 });
}

/** Münzen am Grund, dazwischen ein Zahnrädchen. Dichter dort, wo man von der Halle aus wirft. */
export function coins(kit: Kit): { copper: BufferGeometry[]; brass: BufferGeometry[] } {
  const random = kit.rng("muenzen"), copper: BufferGeometry[] = [], brass: BufferGeometry[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (random() - 0.5) * (i % 3 ? 2.6 : 6.2), r = 0.3 + Math.sqrt(random()) * 0.46, size = 0.0115 + random() * 0.005, lean = random() < 0.2 ? 24 : 4;
    const coin = kit.lathe([[0, 0], [size, 0], [size, 0.003], [0, 0.0024]], { segments: 11, bevel: 0 });
    (i % 2 ? copper : brass).push(kit.place(coin, { at: [Math.sin(a) * r, 0.1 + r * 0.016 + (lean > 5 ? 0.007 : 0.0015), Math.cos(a) * r], rotate: [(random() - 0.5) * lean * 2, random() * 360, (random() - 0.5) * lean] }));
  }
  const teeth = 11, outline = Array.from({ length: teeth * 4 }, (_, i): V2 => { const a = (i / (teeth * 4)) * Math.PI * 2, r = i % 4 < 2 ? 0.021 : 0.0165; return [Math.cos(a) * r, Math.sin(a) * r]; });
  brass.push(kit.place(kit.extrude({ outline, holes: [kit.circle(0.006, 8)] }, { depth: 0.005, bevel: 0, segments: 1 }), { at: [0.17, 0.112, 0.52], rotate: [-86, 6, 20] }));
  return { copper, brass };
}
