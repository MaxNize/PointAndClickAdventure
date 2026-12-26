// Ziegel, Brett, Platte oder Balken mit gebrochenen Kanten vorn und offenem Rücken: Vor einer Wand sieht den Rücken keine Kamera.
// Eine `bevelBox` hat 108 Dreiecke, dies hier 34. Geteilt wird nur entlang der Höhe, und nur so fein, wie gemalt wird.
import type { BufferGeometry } from "three";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type SlabOptions = {
  bevel?: number;
  /** Teilungen entlang y, in gleichen Schritten */
  rows?: number;
  /** Ober- und Unterseite, ohne Angabe da */
  ends?: boolean;
  /** Seitenflächen, ohne Angabe da */
  sides?: boolean;
  /** Von Hand behauen: krumm und ungleich dick, die Zahl ist die Saat */
  hewn?: number;
};
type Rim = [number, number][];
/** Krumm und ungleich dick, wie mit dem Beil behauen */
const crooked = (kit: Kit, seed: number, t: number, i: number, q: number): number => q * (1 + 0.05 * (kit.noise(t, i * 3.1, seed) - 0.5)) + 0.012 * (kit.noise(t * 0.5, seed, i * 5) - 0.5);
/** Mitte im Ursprung, vorn ist +Z, die Länge liegt auf Y. */
export function slab(kit: Kit, w: number, h: number, d: number, { bevel: b = 0.008, rows = 1, ends = true, sides = true, hewn }: SlabOptions = {}): BufferGeometry {
  const back = -d / 2, front = d / 2, x = w / 2, y = h / 2, face: Rim = [[-x, front - b], [-x + b, front], [x - b, front], [x, front - b]];
  const across: Rim = sides ? [[-x, back], ...face, [x, back]] : face, cap: Rim = ends ? [[-y, back], [-y, front - b], [-y + b, front]] : [[-y, front]];
  const along: Rim = [...cap, ...Array.from({ length: rows - 1 }, (_, i): [number, number] => [-y + (h * (i + 1)) / rows, front]), ...[...cap].reverse().map(([v, z]): [number, number] => [-v, z])];
  const n = across.length, index: number[] = [], bend = (v: number, i: number, q: number) => (hewn === undefined ? q : crooked(kit, hewn, v * 1.6 + hewn * 7.3, i, q));
  const points = along.flatMap(([v, deep]) => across.flatMap(([u, z]) => [bend(v, 0, u), v, bend(v, 2, Math.min(z, deep))]));
  for (let r = 0; r < along.length - 1; r++) for (let i = 0; i < n - 1; i++) { const k = r * n + i; index.push(k, k + 1, k + n + 1, k, k + n + 1, k + n); }
  return finish({ points, index }, { along: "y", crease: 32 });
}
/** Dasselbe aus Holz, die Maserung läuft mit der Länge */
export const plankOf = (kit: Kit, w: number, h: number, d: number, options: SlabOptions & { tone?: number } = {}): BufferGeometry => kit.paint(kit.uv(slab(kit, w, h, d, options), "grain", { along: "y" }), { tone: options.tone ?? 0 });
/** Liegend statt stehend: Länge auf X */
export const lying = (kit: Kit, g: BufferGeometry, at: V3): BufferGeometry => kit.place(g, { at, rotate: [0, 0, -90] });
