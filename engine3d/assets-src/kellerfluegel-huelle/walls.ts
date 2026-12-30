// Wände des Kellerflügels: nasser, abgeplatzter Kalk auf Ziegeln, auf Handhöhe eine blank geriebene Rille. Gebaut in der Ansicht der Wand.
import type { BufferGeometry } from "three";
import { KALK, limewash } from "../kit/kalk.ts";
import { finish, type V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BRICK, brick, brickAt, brickLeft } from "../werkstatt-huelle/masonry.ts";
import { type Patch, plaster, THICK } from "../zimmer-huelle/plaster.ts";
import { archOver, FRONT, GROOVE, HOLES, LAP, lengthOf, type Side, SUNK, topOf } from "./measures.ts";

/** Unter den Steinen der Bögen endet der Putz erst hier, neben der Öffnung */
const UNDER = 0.07, clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Abgeplatzter Kalk: Mitte und Halbmesser in der Ansicht der Wand. Frei von Rille, Bögen und Pfeilern. */
const FLAKES: Record<Side, readonly (readonly [u: number, y: number, ru: number, ry: number])[]> = {
  back: [[2.58, 1.95, 0.13, 0.42], [5.5, 0.5, 0.15, 0.3], [6.42, 1.72, 0.13, 0.36], [0.5, 0.5, 0.12, 0.26]],
  left: [[FRONT - 1.25, 2.1, 0.42, 0.28], [FRONT - 2.75, 0.52, 0.46, 0.22], [FRONT - 3.15, 2.6, 0.3, 0.2], [FRONT - 5.85, 1.75, 0.34, 0.36], [FRONT - 0.65, 0.5, 0.18, 0.24]],
  right: [[0.75, 1.75, 0.16, 0.34], [2.05, 2.25, 0.46, 0.3], [3.2, 0.5, 0.34, 0.24], [1.35, 0.55, 0.4, 0.2], [5.95, 2.4, 0.4, 0.3]], front: [],
};
const patchesOf = (side: Side): Patch[] => FLAKES[side].map(([u, y, ru, ry], i) => ({ at: [u, y], r: [ru, ry], seed: `keller-${side}-${i}` }));

/** Felder unter der Rille zwischen den Öffnungen und die Fläche darüber mit den Bögen */
function fields(side: Side): V2[][] {
  const length = lengthOf(side), holes = [...HOLES[side]].sort((a, b) => a.at - b.at), low: V2[][] = [], bottom: V2[] = [[-LAP, GROOVE.hi]], steps = 36;
  let from = -LAP;
  for (const hole of holes) {
    const { at, half } = hole, a = at - half - UNDER, b = at + half + UNDER;
    low.push([[from, -SUNK], [a, -SUNK], [a, GROOVE.lo], [from, GROOVE.lo]]);
    bottom.push([a, GROOVE.hi], ...archOver(hole, UNDER).map(([u, y]): V2 => [u + at, y]), [b, GROOVE.hi]);
    from = b;
  }
  low.push([[from, -SUNK], [length + LAP, -SUNK], [length + LAP, GROOVE.lo], [from, GROOVE.lo]]);
  const top = Array.from({ length: steps + 1 }, (_, i): V2 => { const u = length * (1 - i / steps); return [u, topOf(side, u) + 0.05]; });
  return [...low, [...bottom, [length + LAP, GROOVE.hi], [length + LAP, top[0]![1]], ...top, [-LAP, top[steps]![1]]]];
}
/** Von Hand gezogener Putz: höchstens 10 mm nach hinten, an Rille, Ecken und Decke eben, damit nichts aufklafft */
function hollow(kit: Kit, g: BufferGeometry, side: Side): BufferGeometry {
  const length = lengthOf(side), seed = side.length * 3.1, ease = (t: number) => clamp(t / 0.3);
  return kit.deform(g, (p) => {
    const edge = ease(p.x) * ease(length - p.x) * ease(Math.abs(p.y - 1.05) - 0.03) * ease(topOf(side, p.x) - p.y);
    p.z -= (0.007 * kit.noise(p.x * 1.3 + seed, p.y * 1.5, seed) + 0.003 * kit.noise(p.x * 4.2, p.y * 4.6 + seed, 2.2)) * edge;
  });
}
/** Kalk, von oben mit Laufspuren, über dem Boden nass und dunkel */
function weather(kit: Kit, g: BufferGeometry, side: Side): BufferGeometry {
  const seed = side.length * 5.7 + 3;
  limewash(kit, g, { size: [lengthOf(side), 3.4], seed });
  kit.paint(g, { tone: -0.7, dirt: 0.45, where: ([x, y]) => clamp((kit.noise(x * 3.4 + seed, 1, 4) - 0.52) * 5) * clamp(1.1 - kit.noise(x * 9 + seed, y * 0.5, 2)) * 0.8 });
  return kit.paint(g, { tone: -0.5, wear: 0.35, where: ([, y]) => clamp(1 - y / 0.34) });
}
/** Rille als runde Kehle zwischen den beiden Flächen, blank von Händen */
export function groove(kit: Kit, from: number, to: number): BufferGeometry {
  const { lo, hi, deep } = GROOVE, rows = 6, count = Math.max(1, Math.ceil((to - from) / 0.2)), n = rows + 1, points: number[] = [], index: number[] = [];
  for (let i = 0; i <= count; i++) for (let k = 0; k <= rows; k++) points.push(from + ((to - from) * i) / count, lo + ((hi - lo) * k) / rows, -deep * Math.sin((Math.PI * k) / rows) ** 0.7);
  for (let i = 0; i < count; i++) for (let k = 0; k < rows; k++) { const a = i * n + k; index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
  const g = finish({ points, index }, { crease: 60 });
  kit.paint(g, { tone: -0.35, wear: 1 });
  Object.assign(g.userData, { painted: true });
  return g;
}
/** Steine, die in einem Fleck bloß liegen: jeder mit eigenen Kanten, genau im Verband des Materials */
function bare(kit: Kit, { at: [u, y], r: [ru, ry], seed }: Patch): BufferGeometry[] {
  const random = kit.rng(`steine-${seed}`), out: BufferGeometry[] = [], first = brickAt(u, y - ry)[0], last = brickAt(u, y + ry)[0];
  for (let row = first; row <= last; row++) for (let col = brickAt(u - ru, (row + 0.5) * BRICK.h)[1]; brickLeft(row, col) < u + ru; col++) {
    const off = Math.hypot((brickLeft(row, col) + BRICK.w / 2 - u) / ru, ((row + 0.5) * BRICK.h - y) / ry);
    if (off > 0.95 || random() < 0.12) continue;
    out.push(kit.place(kit.paint(brick(kit, row, col, random, { proud: 0.002 + random() * 0.011, rough: 1.5 }), { tone: -0.35 + (random() - 0.5) * 0.4, dirt: 0.2 }), { at: [0, 0, -THICK] }));
  }
  return out;
}

export type Wall = { lime: BufferGeometry[]; bricks: BufferGeometry[]; rubbed: BufferGeometry[] };
export function wallOf(kit: Kit, side: Side): Wall {
  const patches = patchesOf(side), made = fields(side).map((outline, i, all) => {
    const upper = i === all.length - 1, right = outline[1]![0], left = outline[0]![0];
    const own = patches.filter(({ at: [u, y] }) => (upper ? y > GROOVE.hi : y < GROOVE.lo && u > left && u < right));
    return plaster(kit, outline, [], own, 0.2);
  });
  const gaps = HOLES[side].map(({ at, half }): V2 => [at - half - 0.1, at + half + 0.1]).sort((a, b) => a[0] - b[0]), stops = [-LAP, ...gaps.flat(), lengthOf(side) + LAP];
  return {
    lime: [weather(kit, hollow(kit, kit.merge(made.map((m) => m.face)), side), side), ...made.flatMap((m) => m.edges)],
    bricks: [...made.flatMap((m) => m.bricks).map((g) => kit.paint(g, KALK.brick)), ...patches.flatMap((p) => bare(kit, p))],
    rubbed: gaps.concat([[0, 0]]).map((_, i) => groove(kit, stops[i * 2]!, stops[i * 2 + 1]!)),
  };
}
