// Achteckige Formen der Zinnfigur, Fläche für Fläche gerechnet: gegossen, mit gebrochenen Kanten, an denen das Licht
// hängen bleibt. Neben jeder Kante liegt ein schmaler Streifen eigener Punkte, sonst liefe der blanke Ton über die Fläche.
import type { BufferGeometry } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";

const N = 8, FACE = (2 * Math.PI) / N, HALF = Math.tan(FACE / 2);
const RIM = 0.011;
/** Punkt mit Abnutzung (Kante) und Schmutz (Kehle), je 0 bis 1. */
type Mark = { at: V2; wear: number; dirt: number };

/** Gerade Verbindung zwischen Stützstellen [y, Wert], außerhalb der Randwert. */
export function line(keys: readonly V2[]): (y: number) => number {
  return (y) => {
    const i = keys.findIndex(([at]) => at > y);
    if (i === 0) return keys[0]![1];
    if (i < 0) return keys[keys.length - 1]![1];
    const [a, from] = keys[i - 1]!, [b, to] = keys[i]!;
    return from + ((to - from) * (y - a)) / (b - a);
  };
}

const toward = (from: V2, to: V2, by: number): V2 => {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1]), k = Math.min(by, d * 0.45) / d;
  return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
};

/** Bricht jede Ecke eines Linienzugs und legt links und rechts einen Randstreifen an. Kehlen bekommen Schmutz statt Glanz. */
function bevelled(path: readonly V2[], bevel: number): Mark[] {
  return path.flatMap((p, i): Mark[] => {
    const before = path[i - 1], after = path[i + 1];
    if (!before || !after) return [{ at: p, wear: 0, dirt: 0 }];
    const turn = (p[0] - before[0]) * (after[1] - p[1]) - (p[1] - before[1]) * (after[0] - p[0]), convex = turn > 0;
    if (Math.abs(turn) < 1e-7) return [{ at: p, wear: 0, dirt: 0 }]; // nur eine Zwischenhöhe
    const edge = { wear: convex ? 1 : 0, dirt: convex ? 0 : 1 }, plain = { wear: 0, dirt: 0 };
    return [{ at: toward(p, before, RIM), ...plain }, { at: toward(p, before, bevel), ...edge }, { at: toward(p, after, bevel), ...edge }, { at: toward(p, after, RIM), ...plain }];
  });
}

/** Umriss einer Fläche: Ecken bei ±1, dazwischen `count` Messerfalten. Gibt Punkte (Ort längs −1 bis 1, Tiefe 0 bis 1) von links nach rechts. */
function faceline(count: number): (Mark & { sunk: number })[] {
  const out: (Mark & { sunk: number })[] = [];
  const put = (u: number, sunk: number, wear: number, dirt: number) => out.push({ at: [u, 0], wear, dirt, sunk });
  put(-0.965, 0, 1, 0); put(-0.87, 0.08, 0, 0);
  for (let i = 0; i < count; i++) {
    const u = -1 + (2 * (i + 1)) / count;
    if (i === count - 1) break;
    // Der Stoff läuft schräg nach innen und bricht dann steil nach außen auf die nächste Falte
    put(u - 0.07, 0.9, 0, 0.3); put(u - 0.02, 1, 0, 1); put(u + 0.02, 0.1, 1, 0); put(u + 0.05, 0, 1, 0); put(u + 0.13, 0.06, 0, 0);
  }
  put(0.87, count > 1 ? 0.6 : 0.08, 0, 0); put(0.965, count > 1 ? 0.7 : 0, count > 1 ? 0.3 : 1, 0);
  return out;
}

export type PrismOptions = { bevel?: number; /** Falten je Fläche und ihre Tiefe nach Höhe. */ pleats?: { count: number; depth: (y: number) => number }; /** So fein wird die Höhe geteilt, nötig für Falten und damit die Verdeckung am Rand nicht über die ganze Fläche läuft. */ step?: number };
/** Teilt gerade Strecken in Zwischenhöhen und schließt Boden und Deckel zur Mitte hin. */
function heights(keys: readonly V2[], step: number): V2[] {
  const side = keys.flatMap((k, i): V2[] => {
    const next = keys[i + 1];
    if (!next) return [k];
    const parts = step ? Math.ceil((next[1] - k[1]) / step) : 1;
    return Array.from({ length: parts }, (_, j): V2 => [k[0] + ((next[0] - k[0]) * j) / parts, k[1] + ((next[1] - k[1]) * j) / parts]);
  });
  return [[1e-3, keys[0]![1]], ...side, [1e-3, keys[keys.length - 1]![1]]];
}

/** Verbindet Reihe um Reihe zu Dreiecken, jede Reihe hat `m` Punkte und läuft rundum. */
const skin = (rows: number, m: number): number[] => Array.from({ length: (rows - 1) * m }, (_, k) => {
  const a = k, b = k % m === m - 1 ? k + 1 - m : k + 1;
  return [a, b, b + m, a, b + m, a + m];
}).flat();

const FLAT = { count: 1, depth: () => 0 };

/**
 * Achteckiger Körper um die Hochachse, eine Fläche zeigt nach vorn. `keys` sind [Abstand der Fläche von der Mitte, Höhe]
 * von unten nach oben. Boden und Deckel schließt er selbst.
 */
export function prism(kit: Kit, keys: readonly V2[], { bevel = 0.0032, pleats = FLAT, step = 0 }: PrismOptions = {}): BufferGeometry {
  const { count, depth } = pleats, levels = bevelled(heights(keys, step), bevel), around = faceline(count), points: number[] = [], marks: Mark[] = [];
  for (const { at: [r, y], wear, dirt } of levels) for (let f = 0; f < N; f++) for (const p of around) {
    const a = f * FACE, out = r - depth(y) * p.sunk * Math.min(1, r / 0.06), along = p.at[0] * r * HALF;
    points.push(Math.sin(a) * out + Math.cos(a) * along, y, Math.cos(a) * out - Math.sin(a) * along);
    marks.push({ at: [0, 0], wear: Math.max(wear, r > 0.02 ? p.wear : 0), dirt: Math.max(dirt, p.dirt) });
  }
  return shade(kit, finish({ points, index: skin(levels.length, around.length * N) }, { crease: 58 }), points, marks);
}

/** Zinn: überall blank gewischt, die Kanten heller, die Kehlen dunkel. */
export const TIN = { wear: 1, edge: 1, groove: 0.9 } as const;
function shade(kit: Kit, g: BufferGeometry, points: number[], marks: Mark[]): BufferGeometry {
  const key = (x: number, y: number, z: number) => `${Math.round(x * 2e4)},${Math.round(y * 2e4)},${Math.round(z * 2e4)}`, at = new Map<string, Mark>();
  marks.forEach((mark, i) => at.set(key(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!), mark));
  const of = ([x, y, z]: V3) => at.get(key(x, y, z));
  kit.paint(g, { wear: TIN.wear });
  kit.paint(g, { wear: TIN.edge, tone: 0.5, where: (p) => of(p)?.wear ?? 0 });
  return kit.paint(g, { dirt: TIN.groove, wear: 0, tone: -0.6, where: (p) => of(p)?.dirt ?? 0 });
}

/** Kasten in Zinn mit blanken Kanten. */
export const slab = (kit: Kit, size: V3, at: V3, rotate: V3 = [0, 0, 0]): BufferGeometry =>
  kit.place(kit.paint(kit.refine(kit.bevelBox(size[0], size[1], size[2], { bevel: 0.0045 }), 0.05), { wear: TIN.wear }), { at, rotate });
