// Hinter den Bögen: drei gemauerte Tunnel, die zwei Kammern der Seitenwände und die Treppe hinauf. Nach hinten wird alles schwarz.
import type { BufferGeometry } from "three";
import { block } from "../kit/doorway.ts";
import { finish, type V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { archOver, GROOVE, HOLES, type Hole, JAMB, MOUTHS, type Side, STAND, STEPS, WIDER } from "./measures.ts";

/** So tief hinter der Wand beginnt die Schwärze, und dort ist sie ganz */
const FADE = [0.3, 1.5] as const, /** Grund der Tunnel: gemaltes Schwarz, kein Licht macht es bläulich */ NIGHT = "#020102", clamp = (v: number) => Math.max(0, Math.min(1, v));
type Tube = { /** Weiter als die Öffnung */ grow: number; /** Unterkante der Wände */ floor: number; from: number; to: number; /** Anstieg der Decke je Meter Tiefe */ slope?: number; rille?: boolean };

/** Querschnitt von links unten über den Bogen nach rechts unten, auf Handhöhe mit der Rille */
function section(hole: Hole, { grow, floor, rille = true }: Tube): V2[] {
  const x = hole.half + grow, { lo, hi, deep } = GROOVE, notch = (s: number): V2[] => (rille ? [[s * x, lo], [s * (x + deep * 0.8), lo + 0.012], [s * (x + deep * 0.8), hi - 0.012], [s * x, hi]] : []);
  const leg = (s: number): V2[] => [[s * x, floor], [s * x, (floor + lo) / 2], ...notch(s), [s * x, (hi + hole.spring) / 2]];
  return [...leg(-1), ...archOver(hole, grow, 14), ...leg(1).reverse()];
}
/** Röhre mit Blick nach innen, UV in Metern: U in die Tiefe, V um den Querschnitt, damit die Ziegellagen durchlaufen */
export function tube(hole: Hole, shape: Tube): BufferGeometry {
  const line = section(hole, shape), { from, to, slope = 0, floor } = shape, steps = Math.max(1, Math.ceil((from - to) / 0.22)), n = line.length, points: number[] = [], index: number[] = [], uvs: V2[] = [];
  const around = line.reduce<number[]>((all, [x, y], i) => [...all, i ? all[i - 1]! + Math.hypot(x - line[i - 1]![0], y - line[i - 1]![1]) : floor], []);
  for (let k = 0; k <= steps; k++) {
    const z = from + ((to - from) * k) / steps;
    line.forEach(([x, y], i) => { points.push(x, y + (y >= hole.spring - 0.001 ? slope * (from - z) : 0), z); uvs.push([-z, around[i]!]); });
  }
  for (let k = 0; k < steps; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i, b = a + n; index.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = finish({ points, index, uv: index.flatMap((i) => [...uvs[i]!]) }, { crease: 34 });
  Object.assign(g.userData, { uv: "wall", painted: true });
  return g;
}
const darker = (kit: Kit, g: BufferGeometry, by = 1): BufferGeometry => {
  kit.paint(g, { tone: -1, dirt: 0.9, where: ([, , z]) => clamp((-z - FADE[0]) / (FADE[1] - FADE[0])) * by });
  g.userData.painted = true;
  return g;
};
/** Stufen in der Wand, jede ein Stein mit runder, blank getretener Kante. In der Ansicht der Wand steigen sie in die Tiefe. */
function stairs(kit: Kit, at: number, half: number): BufferGeometry[] {
  const random = kit.rng("keller-stufen"), { from, rise, run, deep } = STEPS, count = Math.floor((from + deep) / run);
  return Array.from({ length: count }, (_, i) => {
    const g = kit.place(kit.bevelBox(2 * half + (i ? 0.02 : 0.3), rise * (i + 1) - 0.004, run + 0.03, { bevel: 0.014, segments: 1, rim: 0 }), { at: [at + (random() - 0.5) * 0.01, (rise * (i + 1)) / 2, from - run * (i + 0.5)] });
    return darker(kit, kit.paint(kit.paint(g, { tone: -0.7 + random() * 0.3, wear: 0.3 }), { wear: 1, tone: 0.25, where: ([x, y]) => clamp(1 - Math.abs(x - at) / 0.4) * clamp((y - rise * (i + 1) + 0.03) * 40) }));
  });
}
export type Behind = { bricks: BufferGeometry[]; stones: BufferGeometry[]; black: BufferGeometry[] };
/** Ein Raum hinter einer Öffnung. Unter den Mündungen liegt der Grund tief, dort setzen die Gangstücke ihren Boden ein. */
function behind(kit: Kit, side: Side, hole: Hole, nr: number): Behind {
  const mouth = side === "back", stair = hole.deep === STEPS.deep, floor = mouth ? -MOUTHS.pit : -0.05, slope = stair ? STEPS.rise / STEPS.run : 0, random = kit.rng(`keller-schwelle-${side}-${nr}`);
  const top = hole.spring + hole.half + 0.1 + slope * hole.deep, put = (g: BufferGeometry) => Object.assign(kit.place(kit.place(g, { at: [hole.at, 0, 0] }), STAND[side]), { userData: { ...g.userData } });
  const walls = tube(hole, { grow: WIDER, floor, from: -JAMB + 0.02, to: -hole.deep, slope });
  kit.paint(walls, { tone: -0.45, dirt: 0.3 }); kit.paint(walls, { tone: -0.6, dirt: 0.4, where: ([x, y]) => clamp(1.1 - y / (0.4 + kit.noise(x * 3, 1, nr) * 0.7)) });
  const end = kit.place(plate(kit, 2 * hole.half + 0.3, top - floor), { at: [0, (top + floor) / 2, -hole.deep + 0.01] }), wide = hole.half + WIDER + 0.02;
  const slab = (x: number, w: number, z0: number, z1: number) => darker(kit, kit.paint(kit.place(block(w - 0.006, z1 - z0 - 0.006, 0.05, 0.008), { at: [x, -0.05 + random() * 0.002, (z0 + z1) / 2], rotate: [-90, 0, 0] }), { tone: -0.7 + random() * 0.3, wear: 0.7 }), 0.9);
  const threshold = [-1, 1].map((s) => slab((s * wide) / 2, wide, -JAMB - 0.03, 0)), rest = mouth || stair ? [] : [-1, 0, 1].flatMap((i) => [slab(i * wide * 0.667, wide * 0.667, -0.65, -JAMB - 0.03), slab(i * wide * 0.667, wide * 0.667, -hole.deep, -0.65)]);
  const pit = mouth ? [kit.place(plate(kit, 2 * wide, hole.deep), { at: [0, floor + 0.01, -hole.deep / 2], rotate: [-90, 0, 0] }), kit.place(plate(kit, 2 * wide, MOUTHS.pit), { at: [0, -MOUTHS.pit / 2 - 0.045, -JAMB - 0.028], rotate: [0, 180, 0] })] : [];
  return { bricks: [put(darker(kit, walls))], stones: [...threshold, ...rest, ...(stair ? stairs(kit, 0, hole.half) : [])].map(put), black: [end, ...pit].map((g) => put(kit.paintColor(g, NIGHT))) };
}
export function hollows(kit: Kit): Behind {
  const all = (["back", "left", "right"] as const).flatMap((side) => HOLES[side].map((hole, i) => behind(kit, side, hole, i)));
  return { bricks: all.flatMap((b) => b.bricks), stones: all.flatMap((b) => b.stones), black: all.flatMap((b) => b.black) };
}
