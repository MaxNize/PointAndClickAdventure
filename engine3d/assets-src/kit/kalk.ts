// Kalk auf Wänden, Gewölben und Bodenziegeln. Alle Töne der gekalkten Räume stehen hier und nirgends sonst: Wer sie ändert, baut danach die
// Modelle neu und backt einmal. Ausgangswerte sind die Wände im Krankenflügel (`krankenfluegel-huelle`).
import type { BufferGeometry } from "three";
import { type Patch, plaster } from "../zimmer-huelle/plaster.ts";
import { finish, type V2 } from "./solid.ts";
import type { Kit } from "./types.ts";

export const KALK = {
  /** Grundton des Putzes, Wolken und blanke Stellen darin */
  wall: 0.85, cloud: 0.15, bare: 1,
  /** Dunkel zur Decke und in den Ecken */
  corner: { tone: -0.35, dirt: 0.3 },
  /** Nasser Streifen über dem Boden */
  damp: { tone: -0.75, dirt: 0.7, high: 0.55 },
  /** Gewölbe: heller Kalk mit Rußflecken */
  vault: 0.7, soot: { tone: -0.2, dirt: 0.35 },
  /** Ziegel unter abgeplatztem Kalk, bis zu dieser Höhe */
  brick: { tone: -0.3, dirt: 0.3 }, flaked: 1.2,
  /** Ziegel im Boden und in Bögen */
  floor: { tone: -0.35, dirt: 0.25 }, arch: { tone: -0.2, dirt: 0.55 },
} as const;

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
type Lime = { /** Länge und Höhe der Wand */ size: V2; seed: number; /** So viel nasser Streifen über dem Boden, 0 bis 1 */ damp?: number; /** Hier ist frisch und glatt gestrichen, 0 bis 1 */ fresh?: (x: number, y: number) => number };

/** Alter Kalk, jedes Jahr überstrichen: wolkig, in den Ecken dunkel, unten nass. Gebaut in XY mit Blick nach +Z, wie die Wand entsteht. */
export function limewash(kit: Kit, g: BufferGeometry, { size: [w, h], seed, damp = 1, fresh = () => 0 }: Lime): BufferGeometry {
  const { noise } = kit, old = (x: number, y: number) => 1 - fresh(x, y);
  kit.paint(g, { tone: KALK.wall });
  kit.paint(g, { tone: KALK.cloud, where: ([x, y]) => Math.max(0, noise(x * 0.7 + seed, y * 0.8, 1.2) - 0.46) * 2.4 * old(x, y) });
  kit.paint(g, { tone: KALK.bare, wear: 0.4, where: ([x, y]) => clamp((noise(x * 1.3 + seed, y * 1.9, 6) - 0.62) * 10) * 0.6 * old(x, y) });
  kit.paint(g, { ...KALK.corner, where: ([x, y]) => Math.max(0, (y - h + 0.6) / 1.6, 0.6 - x / 0.7, 0.6 - (w - x) / 0.7) * 0.8 });
  if (damp > 0) kit.paint(g, { tone: KALK.damp.tone, dirt: KALK.damp.dirt, where: ([x, y]) => clamp(1.15 - y / (KALK.damp.high * (0.5 + noise(x * 1.6 + seed, 2, 3)))) * damp });
  g.userData.painted = true;
  return g;
}
/** Maschen einer Wand (m). Eine schadhafte Stelle liegt immer in der Mitte eines Felds von TILE m, nur dort ist das Netz fein. */
const CELL = 0.25, TILE = 1;
/** Stellen, an denen der Kalk von den Ziegeln gefallen ist, eine je Platz aus `at` (Mitte entlang der Wand). Die Plätze liegen mindestens 1,25 m auseinander. */
export function flakes(kit: Kit, seed: string, at: readonly number[]): Patch[] {
  const random = kit.rng(`kalk-${seed}`), middles = Math.floor((KALK.flaked - TILE / 2) / CELL);
  return at.map((x, i) => ({ at: [Math.round(x / CELL) * CELL, TILE / 2 + Math.floor(random() * middles) * CELL], r: [0.18 + random() * 0.14, 0.12 + random() * 0.16], seed: `${seed}-${i}` }));
}
type Clad = { w: number; spring: number; /** Oberkante über der Stelle x, sonst gerade beim Kämpfer */ top?: (x: number) => number; flaked?: readonly Patch[]; /** So tief steckt die Wand im Boden */ sunk?: number };
/** Punkte der Wand Reihe für Reihe, über dem Kämpfer fünf weitere bis zur Oberkante */
function rowsOf({ w, spring, top = () => spring, sunk = 0.06 }: Clad, columns: number): number[] {
  const low = Math.floor(spring / CELL), rows = [-sunk, ...Array.from({ length: low }, (_, i) => i * CELL), spring], over = top(w / 2) > spring + 0.01 ? 5 : 0, points: number[] = [], xs = Array.from({ length: columns + 1 }, (_, i) => (w * i) / columns);
  for (const y of rows) for (const x of xs) points.push(x, y, 0);
  for (let k = 1; k <= over; k++) for (const x of xs) points.push(x, spring + (Math.max(top(x), spring + 0.001) - spring) * (k / over), 0);
  return points;
}
/** Wandfläche in XY mit Blick nach +Z: gleichmäßiges Netz, darin Felder mit abgeplatztem Kalk samt Bruchkante und Ziegeln dahinter */
export function cladding(kit: Kit, wall: Clad): { face: BufferGeometry[]; edges: BufferGeometry[]; bricks: BufferGeometry[] } {
  const { w, flaked = [] } = wall, columns = Math.round(w / CELL), n = columns + 1, points = rowsOf(wall, columns), index: number[] = [];
  const inTile = (x: number, y: number) => flaked.some(({ at: [px, py] }) => Math.abs(x - px) < TILE / 2 && Math.abs(y - py) < TILE / 2);
  for (let k = 0; k < points.length / 3 / n - 1; k++) for (let i = 0; i < columns; i++) {
    const a = k * n + i, b = a + n;
    if (!inTile((w * (i + 0.5)) / columns, (points[a * 3 + 1]! + points[b * 3 + 1]!) / 2)) index.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const tiles = flaked.map((p) => { const [x, y] = p.at, r = TILE / 2; return plaster(kit, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], [], [p], CELL); });
  return { face: [finish({ points, index }), ...tiles.map((t) => t.face)], edges: tiles.flatMap((t) => t.edges), bricks: tiles.flatMap((t) => t.bricks) };
}
