// Kräuter zum Trocknen: Bündel an einer Latte, die mit zwei Schnüren am Balken hängt.
import type { BufferGeometry } from "three";
import { finish, type V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";

/** Schmales Blatt aus vier Dreiecken, längs geknickt, von beiden Seiten zu sehen */
function leaf(at: V3, dir: V3, side: V3, long: number, wide: number): { points: number[]; index: number[] } {
  const p = (l: number, w: number, up: number): number[] => [0, 1, 2].map((k) => at[k]! + dir[k]! * l * long + side[k]! * w * wide - (k === 1 ? up * long : 0));
  return { points: [...p(0, 0, 0), ...p(0.45, 0.5, 0.02), ...p(0.45, -0.5, 0.02), ...p(0.5, 0, 0.09), ...p(1, 0, 0.16)], index: [0, 1, 3, 1, 4, 3, 0, 3, 2, 2, 3, 4, 0, 3, 1, 1, 3, 4, 0, 2, 3, 2, 4, 3] };
}
export type Bunch = { x: number; long: number; wide: number; stems: number; leaves: number; leafLong: number; tone: number; seed: string };
/** Ein Bündel, die Stiele oben zusammengebunden, hängt vom Ursprung nach unten */
function bunch(kit: Kit, { long, wide, stems, leaves, leafLong, tone, seed }: Bunch): Goods {
  const random = kit.rng(`kraut/${seed}`), stalks: BufferGeometry[] = [], points: number[] = [], index: number[] = [];
  for (let i = 0; i < stems; i++) {
    const a = i * 2.4 + random(), r = Math.sqrt((i + 0.4) / stems) * wide, l = long * (0.78 + 0.22 * random()), dx = Math.cos(a), dz = Math.sin(a) * 0.8, at = (t: number): V3 => [dx * (0.006 + r * t ** 1.5), 0.035 - (l + 0.035) * t, dz * (0.006 + r * t ** 1.5)];
    stalks.push(kit.tube([at(0), at(0.2), at(0.6), at(1)], 0.0015, { radial: 3, bend: 0 }));
    for (let k = 0; k < leaves; k++) {
      const t = 0.36 + (0.64 * (k + random() * 0.6)) / leaves, b = random() * 6.28, dir: V3 = [Math.cos(b) * 0.72, -0.62, Math.sin(b) * 0.72], g = leaf(at(t), dir, [-Math.sin(b), 0, Math.cos(b)], leafLong * (0.7 + 0.6 * random()), leafLong * 0.42), base = points.length / 3;
      points.push(...g.points); index.push(...g.index.map((n) => n + base));
    }
  }
  const foliage = kit.paint(finish({ points, index }, { crease: 80 }), { tone, dirt: 0.15 });
  const tie = kit.tube(Array.from({ length: 10 }, (_, i): V3 => { const a = (i / 10) * Math.PI * 2; return [Math.cos(a) * 0.0105, 0.003 * Math.sin(a), Math.sin(a) * 0.0095]; }), 0.0024, { closed: true, radial: 5, bend: 0 }), loop = kit.tube([[0, 0, 0.008], [0.003, 0.05, 0.004], [0, 0.074, 0]], 0.0014, { radial: 4, bend: 0 });
  return { papier: [own(kit.paint(foliage, { tone: tone + 0.35, where: ([x, y, z]) => Math.max(0, kit.noise(x * 30, y * 30, z * 30) - 0.5) * 2 })), ...stalks.map((g) => own(kit.paint(g, { tone: tone - 0.2, dirt: 0.2 })))], stein: [tie, loop].map((g) => own(kit.paint(g, { tone: 0.1, dirt: 0.7 }))) };
}
const BUNCHES: readonly Bunch[] = [
  { x: -0.4, long: 0.366, wide: 0.088, stems: 13, leaves: 7, leafLong: 0.048, tone: -0.62, seed: "salbei" }, { x: -0.26, long: 0.439, wide: 0.056, stems: 15, leaves: 5, leafLong: 0.031, tone: -0.35, seed: "lavendel" },
  { x: -0.1, long: 0.329, wide: 0.106, stems: 12, leaves: 8, leafLong: 0.06, tone: -0.75, seed: "minze" }, { x: 0.09, long: 0.403, wide: 0.075, stems: 14, leaves: 7, leafLong: 0.041, tone: -0.5, seed: "thymian" },
  { x: 0.24, long: 0.305, wide: 0.094, stems: 12, leaves: 7, leafLong: 0.055, tone: -0.68, seed: "melisse" }, { x: 0.4, long: 0.427, wide: 0.062, stems: 14, leaves: 6, leafLong: 0.036, tone: -0.25, seed: "kamille" },
];
/** Ursprung: Mitte der Latte. `up` ist der Abstand bis zur Unterkante des Balkens. */
export function herbs(kit: Kit, up: number): Goods[] {
  const lath = kit.place(kit.board(1, 0.022, 0.03, { bevel: 0.003, segments: 1, rim: 0 }), { rotate: [0, 1.5, 0.6] }), rope = (s: number) => kit.tube([[s * 0.3, -0.012, 0.018], [s * 0.3, 0.014, 0.018], [s * 0.06, up + 0.01, 0.01], [s * 0.05, up + 0.02, -0.01], [s * 0.3, 0.014, -0.018], [s * 0.3, -0.012, -0.018]], 0.0032, { closed: true, radial: 6, bend: 0.004 });
  return [{ holz: [own(kit.paint(lath, { tone: 0.1 }))], stein: [-1, 1].map((s) => own(kit.paint(rope(s), { tone: 0, dirt: 0.7 }))) }, ...BUNCHES.map((b, i) => Object.fromEntries(Object.entries(bunch(kit, b)).map(([name, list]) => [name, list.map((g) => kit.place(g, { at: [b.x, -0.085, 0.004 * (i % 2)], rotate: [0, i * 47, 0] }))])) as Goods)];
}
