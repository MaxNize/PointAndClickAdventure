// Wände des Lehrgangs: unten Quader wie im Korridor, darüber alter Putz wie im Lehrsaal, oben Rähm, Kopfhölzer und Deckenbalken.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf, slab } from "../lehrsaal-huelle/slab.ts";
import { facing } from "../pruefungssaal-huelle/stone.ts";
import { plaster, type Patch } from "../zimmer-huelle/plaster.ts";
import { APRON, BEAM, DADO, DOORS, GUTTA, LAP, opening, PLATE, ROOM, SUNK, WINDOW } from "./measures.ts";

export type Side = "back" | "left" | "right" | "front";
const { w: W, h: H, d: D } = ROOM;
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
export const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, APRON], rotate: [0, 90, 0] }, front: { at: [W, 0, D], rotate: [0, 180, 0] },
};
export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
export const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
export const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
export const lengthOf = (side: Side): number => (side === "back" || side === "front" ? W : APRON);
type Gap = { from: number; to: number; top: number };
const doorway = (x: number, half: number, top: number): Gap => ({ from: x - half, to: x + half, top });
export const gapsOf = (side: Side): Gap[] => side === "back" ? [...DOORS.back.map((x) => doorway(x, DOORS.half, DOORS.height)), doorway(GUTTA.x, GUTTA.half, GUTTA.height)] : side === "left" ? [doorway(APRON - DOORS.left, DOORS.half, DOORS.height)] : [];
export const pane = (grow = 0): V2[] => opening(grow).map(([u, y]) => [u + WINDOW.z, y]);
export const holesOf = (side: Side, grow = 0): V2[][] => [...gapsOf(side).map(({ from, to, top }) => box(from - grow, to + grow, -SUNK * 0.9, top + grow)), ...(side === "right" ? [pane(grow)] : [])];

const PATCHES: Record<Side, Patch[]> = {
  back: [{ at: [2.35, 2.42], r: [0.36, 0.17], seed: "gang-bank" }, { at: [6.22, 2.62], r: [0.42, 0.15], seed: "gang-aushang" }],
  left: [{ at: [APRON - 2.4, 2.1], r: [0.24, 0.34], seed: "gang-links" }], right: [], front: [],
};
/** Alter Putz: Wolken, helle Flicken, Ruß unter der Decke, speckige Schulterhöhe. Die einzige Farbstelle des Putzes (docs/licht-lehrgang.md). */
export function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  const seed = ["back", "left", "right", "front"].indexOf(side) * 5.1 + 3, { noise } = kit;
  kit.paint(g, { tone: 0.75, where: ([x, y]) => Math.max(0, noise(x * 0.9 + seed, y * 1.1, 0.7) - 0.47) * 2.2 });
  kit.paint(g, { tone: -0.9, where: ([x, y]) => Math.max(0, 0.52 - noise(x * 0.7, y * 0.8 + seed, 2.1)) * 2.2 });
  kit.paint(g, { tone: 0.9, wear: 0.35, where: ([x, y]) => Math.max(0, Math.min(1, (noise(x * 1.9 + seed, y * 2.4, 5) - 0.67) * 14)) * 0.6 });
  kit.paint(g, { wear: 0.5, tone: 0.2, where: ([x, y]) => Math.max(0, 1 - Math.abs(y - 1.3) / 0.32) * Math.max(0, noise(x * 2.6, y * 4, seed) - 0.38) * 1.7 });
  kit.paint(g, { tone: -0.9, dirt: 0.45, where: ([x, y]) => Math.max(0, (y - 2.5) / 0.9, 0.6 - (y - DADO.top) / 0.35) * (0.5 + 0.6 * noise(x * 1.7, y, 4)) });
  return wall(kit.paint(g, { dirt: 0.45, tone: -0.5, where: ([x, y]) => Math.max(0, noise(x * 5.4 + seed, y * 0.35, 3) - 0.57) * 3 * Math.min(1, Math.max(0, (y - 1.1) / 1)) }));
}
export const plasterOf = (kit: Kit, side: Side) => plaster(kit, box(-LAP, lengthOf(side) + LAP, -SUNK, H + 0.04), holesOf(side), PATCHES[side], side === "back" ? 0.2 : 0.26);

/** Stücke einer Wand ohne Türen. Reicht eine Lage (`top`) über die Fensterbank, endet sie am Gewände: Sonst mauert sie das Fenster unten zu. */
function runs(side: Side, top = 0): [number, number][] {
  const out: [number, number][] = [], glass = side === "right" && top > WINDOW.sill ? [{ from: WINDOW.z - WINDOW.half - 0.225, to: WINDOW.z + WINDOW.half + 0.225 }] : []; let at = 0;
  for (const { from, to } of [...gapsOf(side), ...glass].sort((a, b) => a.from - b.from)) { out.push([at, from]); at = to; }
  return [...out, [at, lengthOf(side)]];
}
type Course = { from: number; to: number; row: number; low: number };
const quoin = (kit: Kit, a: number, b: number, y: number, h: number, proud: number, tone: number, bevel = 0.011) => kit.paint(kit.place(slab(kit, b - a - 0.006, h - 0.006, 0.09, { bevel, rows: 2 }), { at: [(a + b) / 2, y, proud - 0.045] }), { tone: tone * 0.7 - 0.62, dirt: 0.5 });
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
/** Sockel: Fußschicht, drei Lagen, Gurt. An der Vorderwand flach, dort stehen die Gesprächskameras. */
export function plinth(kit: Kit, side: Side): BufferGeometry[] {
  const random = kit.rng(`sockel-lehrgang-${side}`), low = side === "front" ? 0.4 : 1, rows = Math.floor(DADO.top / DADO.course);
  const out = [
    ...Array.from({ length: rows }, (_, row) => runs(side, (row + 1) * DADO.course).flatMap(([from, to]) => course(kit, random, { from, to, row, low }))).flat(),
    ...runs(side, DADO.top).map(([from, to]) => quoin(kit, from, to, rows * DADO.course + 0.028, 0.062, 0.075 * low, -0.1, 0.02)),
  ];
  // Von hinten sieht die Standardkamera durch die Vorderwand: Dort bleibt nur stehen, was in den Raum zeigt.
  return side === "front" ? out.map((g) => facing(g, [0, 0, 1], 0.3)) : out;
}

/** Rähm an beiden Längswänden, darauf die Balken, darunter je ein geschwungenes Kopfholz an der Rückwand. Unterkante überall über 2,55 m. */
export function timber(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], { y, h, d } = PLATE;
  out.push(lying(kit, plankOf(kit, h, W + 0.3, d, { bevel: 0.014, rows: 30, ends: false, hewn: 5, tone: -0.1 }), [W / 2, y, d / 2 - 0.02]));
  const front = kit.place(lying(kit, plankOf(kit, h, W + 0.3, 0.05, { bevel: 0.012, rows: 12, ends: false, tone: -0.2 }), [0, y, 0.025]), { at: [W / 2, 0, D], rotate: [0, 180, 0] });
  out.push(facing(front, [0, 0, -1], 0.3));
  for (const [i, x] of BEAM.x.entries()) {
    const under = y + h / 2 + 0.005, knee = kit.extrude([[0, 0], [0.06, 0.02], [0.1, 0.1], [0.22, 0.24], [0.44, 0.33], [0.5, 0.42], [0, 0.42]], { depth: 0.13, bevel: 0.009, segments: 1, rim: 0, center: true });
    const beam = kit.place(plankOf(kit, BEAM.w, APRON + 0.1, BEAM.h, { bevel: 0.016, rows: 18, ends: false, hewn: i + 11, tone: -0.25 + (i % 3) * 0.14 }), { at: [x, under + BEAM.h / 2, APRON / 2], rotate: [90, 0, 0] });
    out.push(beam, kit.paint(kit.uv(kit.place(knee, { at: [x, under - 0.42, 0.075], rotate: [0, -90, 0] }), "grain", { along: "y" }), { tone: -0.05, wear: 0.2 }));
  }
  return out;
}
/** Deckenbretter längs, nur von unten zu sehen */
export const ceiling = (kit: Kit): BufferGeometry[] => Array.from({ length: 21 }, (_, i) => facing(kit.place(kit.refine(kit.board(W + 0.4, 0.03, 0.277, { bevel: 0, rim: 0, tone: -0.55 + kit.noise(i * 7.3, 1, 2) * 0.6 }), 0.5), { at: [W / 2, H + 0.008, (i + 0.5) * 0.28 - 0.1] }), [0, -1, 0], 0.5));
