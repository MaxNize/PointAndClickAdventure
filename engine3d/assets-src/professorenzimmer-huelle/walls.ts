// Wände des Professorenzimmers: unten Quader wie im Gang, darüber alter Putz, dessen Risse mit Leim verstrichen sind.
import type { BufferGeometry } from "three";
import { bead } from "../kit/mend.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { slab } from "../lehrsaal-huelle/slab.ts";
import { facing } from "../pruefungssaal-huelle/stone.ts";
import { plaster, type Patch } from "../zimmer-huelle/plaster.ts";
import { arch, DADO, EXIT, LAP, ROOM, STORE_DOOR, SUNK, WINDOW } from "./measures.ts";

export type Side = "back" | "left" | "right" | "front";
export const SIDES: readonly Side[] = ["back", "left", "right", "front"];
const { w: W, h: H, d: D } = ROOM;
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
export const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, D], rotate: [0, 90, 0] }, front: { at: [W, 0, D], rotate: [0, 180, 0] },
};
export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
export const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
export const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
export const lengthOf = (side: Side): number => (side === "back" || side === "front" ? W : D);
type Gap = { from: number; to: number; top: number };
const doorway = (x: number, half: number, top: number): Gap => ({ from: x - half, to: x + half, top });
export const gapsOf = (side: Side): Gap[] => (side === "back" ? [doorway(STORE_DOOR.x, STORE_DOOR.half, STORE_DOOR.height)] : side === "right" ? [doorway(EXIT.z, EXIT.half, EXIT.height)] : []);
export const holesOf = (side: Side): V2[][] => [...gapsOf(side).map(({ from, to, top }) => box(from, to, -SUNK * 0.9, top)), ...(side === "back" ? [arch()] : [])];

export const PATCHES: Record<Side, Patch[]> = {
  back: [{ at: [1.75, 2.62], r: [0.34, 0.2], seed: "professor-links" }, { at: [7.35, 1.72], r: [0.26, 0.34], seed: "professor-rechts" }],
  left: [], right: [{ at: [2.5, 2.2], r: [0.3, 0.4], seed: "professor-gang" }], front: [],
};
/** Alter Putz: Wolken, helle Flicken, Ruß unter der Decke, speckige Schulterhöhe. Die einzige Farbstelle des Putzes (docs/licht-professorenzimmer.md). */
export function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  const seed = SIDES.indexOf(side) * 6.3 + 11, { noise } = kit;
  kit.paint(g, { tone: 0.7, where: ([x, y]) => Math.max(0, noise(x * 0.9 + seed, y * 1.1, 0.7) - 0.47) * 2.2 });
  kit.paint(g, { tone: -0.9, where: ([x, y]) => Math.max(0, 0.52 - noise(x * 0.7, y * 0.8 + seed, 2.1)) * 2.2 });
  kit.paint(g, { tone: 0.9, wear: 0.35, where: ([x, y]) => Math.max(0, Math.min(1, (noise(x * 1.9 + seed, y * 2.4, 5) - 0.66) * 14)) * 0.6 });
  kit.paint(g, { wear: 0.5, tone: 0.2, where: ([x, y]) => Math.max(0, 1 - Math.abs(y - 1.3) / 0.32) * Math.max(0, noise(x * 2.6, y * 4, seed) - 0.38) * 1.7 });
  kit.paint(g, { tone: -0.9, dirt: 0.45, where: ([x, y]) => Math.max(0, (y - 2.75) / 0.9, 0.6 - (y - DADO.top) / 0.35) * (0.5 + 0.6 * noise(x * 1.7, y, 4)) });
  return wall(kit.paint(g, { dirt: 0.45, tone: -0.5, where: ([x, y]) => Math.max(0, noise(x * 5.4 + seed, y * 0.35, 3) - 0.57) * 3 * Math.min(1, Math.max(0, (y - 1.1) / 1)) }));
}
export const plasterOf = (kit: Kit, side: Side) => plaster(kit, box(-LAP, lengthOf(side) + LAP, -SUNK, H + 0.04), holesOf(side), PATCHES[side], side === "back" ? 0.19 : 0.26);

/** Risse im Putz, mit Leim verstrichen: Er flickt auch Wände. Ansicht der Wand: Anfang, Richtung in Grad, Länge */
const CRACKS: Partial<Record<Side, readonly (readonly [number, number, number, number])[]>> = {
  back: [[2.95, 2.36, 200, 1.1], [6.02, 2.52, -28, 1.5], [0.35, 1.25, 72, 1.2], [8.7, 1.1, 104, 1.3]], left: [[5.3, 2.7, -62, 1.4]], right: [[1.85, 2.5, 35, 0.9]],
};
export function mended(kit: Kit, side: Side): BufferGeometry[] {
  const random = kit.rng(`risse-${side}`);
  return (CRACKS[side] ?? []).flatMap(([x0, y0, deg, long], n) => {
    const line: V3[] = [[x0, y0, 0.002]], forks: V3[][] = []; let turn = (deg * Math.PI) / 180;
    for (let s = 0; s < long;) {
      const [x, y] = line[line.length - 1], d = 0.07 + random() * 0.13; turn += (random() - 0.5) * 0.9; s += d;
      line.push([x + Math.cos(turn) * d, y + Math.sin(turn) * d, 0.002]);
      if (random() < 0.14) { const a = turn + (random() < 0.5 ? -0.8 : 0.8), l = 0.1 + random() * 0.16; forks.push([line[line.length - 1], [x + Math.cos(turn) * d + Math.cos(a) * l, y + Math.sin(turn) * d + Math.sin(a) * l, 0.002]]); }
    }
    // Hinter der Ecke des Zimmers ist Schluss: Dort stünde der Leim im Gang vor der Wand.
    const end = line.findIndex(([x]) => x < 0 || x > lengthOf(side)), cut = [end < 0 ? line : line.slice(0, end), ...forks.filter((f) => f.every(([x]) => x >= 0 && x <= lengthOf(side)))];
    return cut.map((l, i) => bead(kit, l, { r: i ? 0.0045 : 0.0075, high: 0.55, low: 0.2, uneven: 0.8, seed: n * 7 + i, sides: 5 }));
  });
}

type Course = { from: number; to: number; row: number; low: number };
const quoin = (kit: Kit, a: number, b: number, y: number, h: number, proud: number, tone: number, bevel = 0.011) => kit.paint(kit.place(slab(kit, b - a - 0.006, h - 0.006, 0.09, { bevel, rows: 2 }), { at: [(a + b) / 2, y, proud - 0.045] }), { tone: tone * 0.7 - 0.62, dirt: 0.5 });
function runs(side: Side): [number, number][] {
  const out: [number, number][] = []; let at = 0;
  for (const { from, to } of gapsOf(side)) { out.push([at, from]); at = to; }
  return [...out, [at, lengthOf(side)]];
}
/** Eine Lage Quader, unten im Schmutz der Schuhe */
function course(kit: Kit, random: () => number, { from, to, row, low }: Course): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (let x = from - (row % 2) * 0.3 - random() * 0.12; x < to;) {
    const w = DADO.stone * (0.72 + random() * 0.6), a = Math.max(from, x), b = to - x - w < 0.1 ? to : x + w, proud = (row ? 0.03 : 0.052) + random() * 0.007, tone = (row ? -0.35 : -0.6) + random() * 0.55;
    if (b - a > 0.05) out.push(kit.paint(quoin(kit, a, b, DADO.course * (row + 0.5), DADO.course, proud * low, tone), { dirt: 1, tone: -1, where: ([, y]) => Math.max(0, 1 - y / 0.3) * 0.7 }));
    x = b;
  }
  return out;
}
/** Sockel: Fußschicht, drei Lagen, Gurt. An der Vorderwand flach. */
export function plinth(kit: Kit, side: Side): BufferGeometry[] {
  const random = kit.rng(`sockel-professor-${side}`), low = side === "front" ? 0.4 : 1, rows = Math.floor(DADO.top / DADO.course);
  const out = [
    ...Array.from({ length: rows }, (_, row) => runs(side).flatMap(([from, to]) => course(kit, random, { from, to, row, low }))).flat(),
    ...runs(side).map(([from, to]) => quoin(kit, from, to, rows * DADO.course + 0.028, 0.062, 0.075 * low, -0.1, 0.02)),
  ];
  // Von hinten sieht die Standardkamera durch die Vorderwand: Dort bleibt nur stehen, was in den Raum zeigt.
  return side === "front" ? out.map((g) => facing(g, [0, 0, 1], 0.3)) : out;
}
/** Keilsteine um das Bogenfenster, einer ist gesprungen und sitzt tiefer */
export function archStones(kit: Kit): BufferGeometry[] {
  const random = kit.rng("keilsteine-professor"), n = 17, out: BufferGeometry[] = [], { x, low, half, rise } = WINDOW;
  for (let i = 0; i < n; i++) {
    const t0 = (Math.PI * i) / n, t1 = (Math.PI * (i + 1)) / n, far = i === 8 ? 0.165 : 0.125 + random() * 0.025, on = (t: number, r: number): V2 => [x + Math.cos(t) * (half + r), low + Math.sin(t) * (rise + r)], m = (t0 + t1) / 2, e = 0.0025;
    const stone = kit.extrude([on(t0 + e, far), on(m, far), on(t1 - e, far), on(t1 - e, -0.008), on(m, -0.008), on(t0 + e, -0.008)], { depth: 0.11, bevel: 0.01, segments: 1, rim: 0 });
    out.push(kit.paint(kit.place(stone, { at: [0, 0, (i === 5 ? -0.062 : -0.05) + random() * 0.008] }), { tone: -0.65 + random() * 0.4, dirt: 0.4 }));
  }
  return out;
}
