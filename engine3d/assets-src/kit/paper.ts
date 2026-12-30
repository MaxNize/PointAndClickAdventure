// Papierbausatz: ein Blatt aus Werten (Format, Falten, gerissene Kanten, Flecken, Wellen) und eine Feder, deren Striche genau auf ihm liegen.
// Das Blatt steht aufrecht, Schauseite +Z, Ursprung unten in der Mitte. Einbinden: import { paper, pen } from "../kit/paper.ts".
import type { BufferGeometry } from "three";
import { script } from "./script.ts";
import { finish, type V2 } from "./solid.ts";
import type { Kit } from "./types.ts";

export type Side = "left" | "right" | "top" | "bottom";
/** Ort und Höhe eines Knicks in Metern, plus steht nach vorn */
export type Crease = readonly [at: number, deep: number];
export type PaperSpec = {
  wide: number; high: number; seed: string;
  /** Helligkeit −1 bis 1 */ tone?: number;
  /** Rissige Kanten, Tiefe in Metern */ torn?: Partial<Record<Side, number>>;
  folds?: { x?: readonly Crease[]; y?: readonly Crease[] };
  /** Wasserränder [x, y, Radius] */ stains?: readonly (readonly [number, number, number])[];
  /** Wellen nach Nässe, Höhe in Metern */ wet?: number;
  /** Eigene Wölbung */ curl?: (x: number, y: number) => number;
  /** Wie abgegriffen Rand und Knicke sind, 0 bis 1 */ worn?: number;
  /** Maschenweite */ step?: number;
};
export type Paper = { page: BufferGeometry; /** Legt Flaches auf das Blatt, `back` auf die Rückseite, dort liest es sich von −Z */ lay: (list: BufferGeometry[], back?: boolean) => BufferGeometry };
const THICK = 0.0006, CLEAR = 0.0003, RIDGE = 0.009;
const PLAIN = { tone: 0.8, torn: {}, folds: {}, stains: [], wet: 0, curl: () => 0, worn: 0.4, step: 0.005 } satisfies Partial<PaperSpec>;

/** Gleichmäßige Teilung, die jeden Knick genau trifft */
function lines(from: number, to: number, step: number, folds: readonly Crease[] = []): number[] {
  const n = Math.max(2, Math.round((to - from) / step)), out = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  for (const [at] of folds) { const i = Math.round(((at - from) / (to - from)) * n); if (i > 0 && i < n) out[i] = at; }
  return out;
}

export function paper(kit: Kit, spec: PaperSpec): Paper {
  const { wide, high, seed, tone, torn, folds, stains, wet, curl, worn, step }: Required<PaperSpec> = { ...PLAIN, ...spec }, half = wide / 2, shift = kit.rng(seed)() * 50;
  const ridge = (at: number, list: readonly Crease[] = []) => list.reduce((sum, [f, deep]) => sum + deep * Math.exp(-Math.abs(at - f) / RIDGE), 0);
  const wave = (x: number, y: number) => wet * (0.4 + 0.6 * Math.max(Math.abs(x) / half, Math.abs(y / high - 0.5) * 2) ** 3) * Math.sin(x * 58 + shift) * Math.cos(y * 41 + shift);
  const bend = (x: number, y: number) => ridge(x, folds.x) + ridge(y, folds.y) + wave(x, y) + curl(x, y);
  const rip = (side: Side, t: number, near: number) => (torn[side] ?? 0) * Math.max(0, 1 - near / 0.012) * (0.55 * kit.noise(t * 45 + shift, side.length, 0) + 0.45 * kit.noise(t * 260 + shift, 7, side.length));
  const xs = lines(-half, half, step, folds.x), ys = lines(0, high, step, folds.y), points: number[] = [], index: number[] = [], nx = xs.length, ny = ys.length;
  for (const z of [THICK, 0]) for (const y of ys) for (const x of xs) {
    const px = x + rip("left", y, x + half) - rip("right", y, half - x), py = y + rip("bottom", x, y) - rip("top", x, high - y);
    points.push(px, py, bend(px, py) + z);
  }
  const at = (i: number, j: number, back: number) => back * nx * ny + j * nx + i, quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, a, c, d);
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { quad(at(i, j, 0), at(i + 1, j, 0), at(i + 1, j + 1, 0), at(i, j + 1, 0)); quad(at(i, j + 1, 1), at(i + 1, j + 1, 1), at(i + 1, j, 1), at(i, j, 1)); }
  for (let i = 0; i < nx - 1; i++) { quad(at(i, 0, 1), at(i + 1, 0, 1), at(i + 1, 0, 0), at(i, 0, 0)); quad(at(i, ny - 1, 0), at(i + 1, ny - 1, 0), at(i + 1, ny - 1, 1), at(i, ny - 1, 1)); }
  for (let j = 0; j < ny - 1; j++) { quad(at(0, j, 0), at(0, j + 1, 0), at(0, j + 1, 1), at(0, j, 1)); quad(at(nx - 1, j, 1), at(nx - 1, j + 1, 1), at(nx - 1, j + 1, 0), at(nx - 1, j, 0)); }
  const page = kit.paint(finish({ points, index }, { crease: 50 }), { tone, dirt: 0.06 }), rim = (x: number, y: number) => Math.min(half - Math.abs(x), y, high - y);
  const crack = (v: number, list: readonly Crease[] = []) => list.reduce((most, [f]) => Math.max(most, Math.exp(-(((v - f) / 0.0026) ** 2))), 0);
  kit.paint(page, { tone: tone - 0.7, dirt: 0.6, where: ([x, y]) => worn * Math.max(0.75 * Math.max(0, 1 - rim(x, y) / 0.008), 0.8 * crack(x, folds.x), 0.8 * crack(y, folds.y), 0.5 * Math.max(0, kit.noise(x * 34 + shift, y * 34, 3) - 0.55) * 2) });
  if (stains.length > 0) {
    const away = (x: number, y: number) => Math.min(...stains.map(([a, b, r]) => (Math.hypot(x - a, y - b) - r - 0.006 * kit.noise(x * 55, y * 55, r * 90)) / 0.004));
    kit.paint(page, { tone: tone - 0.35, dirt: 0.25, where: ([x, y]) => (away(x, y) < 0 ? 0.8 : 0) });
    kit.paint(page, { tone: tone - 1.2, dirt: 0.7, where: ([x, y]) => 0.8 * Math.exp(-(away(x, y) ** 2)) });
  }
  page.userData.painted = true;
  const lay = (list: BufferGeometry[], back = false) => kit.deform(back ? kit.place(kit.merge(...list), { rotate: [0, 180, 0] }) : kit.merge(...list), (p) => { p.z += bend(p.x, p.y) + (back ? -CLEAR : THICK + CLEAR); });
  return { page, lay };
}

/** Teilt lange Strecken, damit ein Strich jedem Knick im Blatt folgt */
const split = (raw: readonly V2[]): V2[] => raw.flatMap((p, i): V2[] => {
  const q = raw[i + 1];
  if (!q) return [p];
  const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.0025));
  return Array.from({ length: n }, (_, k): V2 => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
});
/** Flache Bänder entlang von Linien, in der Mitte drückt die Feder auf. Ein Viertel der Dreiecke von `feather`. */
export function ribbons(list: readonly (readonly V2[])[], wide: number): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const raw of list) {
    const [from, to] = [raw[0]!, raw.at(-1)!], dot = raw.length < 3 && Math.hypot(to[0] - from[0], to[1] - from[1]) < wide * 2, line = dot ? [from, [from[0] + wide * 2.4, from[1] + wide * 0.6] as V2] : split(raw), first = points.length / 3;
    line.forEach(([x, y], i) => {
      const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], w = (wide * (dot ? 1.5 : 0.6 + 0.7 * Math.sin(Math.PI * Math.min(1, (i / (line.length - 1)) * 1.1 + 0.08)))) / (Math.hypot(dx, dy) || 1);
      points.push(x - dy * w, y + dx * w, 0, x + dy * w, y - dx * w, 0);
      if (i > 0) { const k = first + i * 2; index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); }
    });
  }
  const g = finish({ points, index }, { crease: 60 });
  g.userData.painted = true;
  return g;
}
export type PenOptions = { /** Höhe von „x“ in Metern */ size: number; seed: string; /** halbe Strichbreite */ wide?: number; align?: "left" | "center"; hand?: number; slant?: number; narrow?: number; /** Zeilenabstand */ line?: number };
/** Lesbare Handschrift, je Eintrag eine Zeile, `at` ist der Fuß der ersten */
export const pen = (kit: Kit, text: readonly string[], [x, y]: V2, { size, seed, wide = size * 0.085, align = "left", hand = 0.09, slant = 0.2, narrow = 0.9, line = size * 2.6 }: PenOptions): BufferGeometry =>
  ribbons(text.flatMap((row, i) => script(row, [x, y - i * line], { size, hand, slant, align, narrow, random: kit.rng(`${seed}-${i}`) }).strokes), wide);
