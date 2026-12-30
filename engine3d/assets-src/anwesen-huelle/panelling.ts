// Täfelung des Salons in der Ansicht von innen (x nach rechts, z in den Raum): Rahmen mit Füllungen in zwei Reihen, Sockel, Brustleiste, Gesims.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";
import { DADO, DOOR, WINDOW } from "./measures.ts";

export type Run = { from: number; to: number };
const STILE = 0.105, BAY = 0.76, FACE = 0.034;
/** Füllungen: Unter- und Oberkante beider Reihen */
const ROWS = [[0.31, 0.98], [1.2, 2.98]] as const;
/** Querhölzer zwischen den Rahmen: Mitte und Höhe */
const RAILS = [[0.25, 0.12], [1.09, 0.22], [3.05, 0.14]] as const;
/** Leisten über die ganze Länge: Höhe, Tiefe, Mitte, Ton */
const STRIPS = [[0.2, 0.052, 0.1, -0.45], [0.028, 0.066, 0.212, 0], [0.05, 0.078, 1.09, 0.15], [0.07, 0.072, DADO - 0.09, -0.1], [0.045, 0.12, DADO - 0.035, 0], [0.028, 0.15, DADO, 0.2]] as const;
/** Füllung mit gestochenem Rand: Einzug und Tiefe von außen nach innen */
const STEPS = [[0, FACE], [0.012, 0.014], [0.028, 0.009], [0.085, 0.024], [0.09, 0.03]] as const;

/** Füllung um die Mitte: ein Viereck im anderen, jedes in seiner Tiefe */
export function fielded(kit: Kit, w: number, h: number, along: "x" | "y", offset: number): BufferGeometry {
  const points = STEPS.flatMap(([inset, z]): number[] => { const x = w / 2 - inset, y = h / 2 - inset; return [-x, -y, z, x, -y, z, x, y, z, -x, y, z]; }), index: number[] = [], last = (STEPS.length - 1) * 4;
  for (let r = 0; r < last; r += 4) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; index.push(r + i, r + j, r + j + 4, r + i, r + j + 4, r + i + 4); }
  return kit.uv(finish({ points, index: [...index, last, last + 1, last + 2, last, last + 2, last + 3] }, { along, crease: 12 }), "grain", { along, offset: [offset, offset * 0.7] });
}
const strip = (kit: Kit, from: number, to: number, [h, d, y, tone]: readonly [number, number, number, number]) =>
  edges(kit, kit.place(kit.board(to - from, h, d, { bevel: Math.min(h, d) * 0.22, rim: 0, tone }), { at: [(from + to) / 2, y, d / 2 - 0.004] }), 0.5);

/** Ein Wandstück ohne Öffnung */
export function panelled(kit: Kit, { from, to }: Run, seed: string): BufferGeometry[] {
  const random = kit.rng(`salon-${seed}-${from.toFixed(2)}`), bays = Math.max(1, Math.round((to - from) / BAY)), step = (to - from - STILE) / bays, out: BufferGeometry[] = [];
  const tone = () => -0.35 + random() * 0.35, waxed = (g: BufferGeometry) => edges(kit, kit.paint(g, { tone: tone() }), 0.55);
  for (let i = 0; i <= bays; i++) {
    const x = from + STILE / 2 + i * step, mid = x + step / 2, gap = step - STILE;
    out.push(waxed(kit.place(plankOf(kit, STILE, 2.94, FACE, { bevel: 0.003, rows: 3, ends: false, sides: false }), { at: [x, 1.65, FACE / 2] })));
    if (i === bays) break;
    for (const [y, h] of RAILS) out.push(waxed(lying(kit, plankOf(kit, h, gap, FACE, { bevel: 0.003, ends: false, sides: false }), [mid, y, FACE / 2])));
    for (const [lo, hi] of ROWS) out.push(waxed(kit.place(fielded(kit, gap, hi - lo, "y", random() * 3), { at: [mid, (lo + hi) / 2, 0] })));
  }
  return [...out, ...STRIPS.map((s) => strip(kit, from, to, s))];
}
/** Leisten auf der Bespannung: Stäbe über jedem zweiten Feld, oben ein Gesims in zwei Stufen */
export function battens(kit: Kit, length: number, high: number): BufferGeometry[] {
  const count = Math.round(length / 1.5), y = (DADO + high) / 2;
  return [
    ...Array.from({ length: count + 1 }, (_, i) => edges(kit, kit.place(plankOf(kit, 0.05, high - DADO, 0.026, { bevel: 0.006, rows: 3, ends: false, tone: -0.2 }), { at: [(i / count) * length, y, 0.013] }), 0.4)),
    strip(kit, 0, length, [0.16, 0.06, high - 0.08, -0.25]), strip(kit, 0, length, [0.05, 0.14, high - 0.03, 0]),
  ];
}
const casing = (kit: Kit, x: number, half: number, lo: number, hi: number, proud: number): BufferGeometry[] => [
  ...[-1, 1].map((s) => kit.place(plankOf(kit, 0.12, hi - lo + 0.12, proud, { bevel: 0.01, rows: 4, tone: -0.2 }), { at: [x + s * (half + 0.06), (lo + hi + 0.12) / 2, proud / 2] })),
  lying(kit, plankOf(kit, 0.12, 2 * half, proud, { bevel: 0.01, rows: 2, tone: -0.2 }), [x, hi + 0.06, proud / 2]),
  strip(kit, x - half - 0.15, x + half + 0.15, [0.045, proud + 0.06, hi + 0.14, 0.1]),
].map((g) => edges(kit, g, 0.6));
/** Über der Tür ein Fries unter dem durchlaufenden Gesims, unter jeder Fensterbank ein Sockelbrett: Dort unterbricht die Öffnung die Täfelung. */
export const overDoor = (kit: Kit, x: number): BufferGeometry[] => {
  const half = DOOR.half + 0.12, lo = DOOR.height + 0.08;
  return [lying(kit, plankOf(kit, DADO - lo, 2 * half, FACE, { bevel: 0.003, rows: 3, tone: -0.25 }), [x, (lo + DADO) / 2, FACE / 2]), ...STRIPS.slice(3).map((s) => strip(kit, x - half, x + half, s))];
};
export const underWindow = (kit: Kit, x: number): BufferGeometry[] => [strip(kit, x - WINDOW.half - 0.12, x + WINDOW.half + 0.12, [WINDOW.sill + 0.02, 0.052, WINDOW.sill / 2, -0.45])];
export const windowCasing = (kit: Kit, x: number) => casing(kit, x, WINDOW.half, WINDOW.sill, WINDOW.top, 0.05);
/** Rahmen der Tür. `x` ist ihre Mitte in der Wandansicht. */
export const doorCasing = (kit: Kit, x: number) => casing(kit, x, DOOR.half, 0, DOOR.height, 0.085);

/** Fenster: Laibung aus Holz, Sprossen, eine tiefe Bank. Die Scheibe ist gemalt und steht im Index. */
export function sashes(kit: Kit, x: number): BufferGeometry[] {
  const { half, sill, top, pane } = WINDOW, bar = (w: number, h: number, at: V3, d = 0.05) => kit.place(kit.board(w, h, d, { bevel: 0.006, rim: 0, tone: -0.4 }), { at });
  const high = top - sill, mid = (sill + top) / 2, z = pane + 0.03;
  return [
    ...[-1, 1].map((s) => bar(0.055, high, [x + s * (half - 0.027), mid, z])), bar(2 * half, 0.07, [x, sill + 0.035, z]), bar(2 * half, 0.055, [x, top - 0.027, z]), bar(0.045, high, [x, mid, z + 0.004]),
    ...[1, 2, 3, 4].map((i) => bar(2 * half, 0.024, [x, sill + (high * i) / 5, z - 0.008], 0.03)),
  ];
}
