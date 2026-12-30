// Kleinteile, die im Krankenflügel mehrfach vorkommen: Emaille, Schalen, Löffel, gefaltetes Leinen, helles Holz. Fuß bei y = 0.
import type { BufferGeometry } from "three";
import { walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";

export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Gescheuertes helles Holz, Kanten abgestoßen */
export const pale = (kit: Kit, g: BufferGeometry, tone = 0, seed = "hell"): BufferGeometry => walnut(kit, g, tone + 0.32, { wear: 0.55, dirt: 0.35, spread: 0.14, seed });
/** Weiße Emaille ist Kalk auf `stein`. `rim`: ab dieser Höhe der dunkle Rand, darunter ist er stellenweise breiter, weil dort etwas abgeplatzt ist. */
export function enamel(kit: Kit, g: BufferGeometry, { rim = Infinity, tone = 0.6, seed = 0 }: { rim?: number; tone?: number; seed?: number } = {}): BufferGeometry {
  kit.paint(g, { tone, dirt: 1 });
  kit.paint(g, { tone: -0.85, dirt: 0, where: ([x, y, z]) => (y > rim - 0.004 ? Math.max(0, Math.min(1, (kit.noise(x * 46 + seed, y * 40, z * 46) - 0.68) * 16)) : 0) });
  return own(kit.paint(g, { tone: -0.9, dirt: 0.05, where: ([, y]) => (y > rim ? 1 : 0) }));
}
/** Abgeplatzte Stellen auf einer runden Wand: je Stelle Winkel in Grad, Höhe und Radius der Wand */
export function chips(kit: Kit, seed: string, spots: readonly V3[]): BufferGeometry[] {
  const random = kit.rng(`platzer/${seed}`);
  return spots.map(([turn, y, r]) => {
    const size = 0.003 + random() * 0.005, a = (turn * Math.PI) / 180, blob = Array.from({ length: 9 }, (_, i): V2 => { const b = (i / 9) * Math.PI * 2, q = size * (0.7 + random() * 0.6); return [Math.cos(b) * q, Math.sin(b) * q * 1.25]; });
    return own(kit.paint(kit.place(kit.extrude(blob, { depth: 0.001, bevel: 0, rim: 0 }), { at: [Math.sin(a) * (r - 0.0005), y, Math.cos(a) * (r - 0.0005)], rotate: [0, turn, 0] }), { tone: -0.9, dirt: 0 }));
  });
}
/** Gefäß aus einem Außenprofil, 2 mm Wand, innen hohl */
export function vessel(kit: Kit, line: readonly V2[], { wall = 0.002, segments = 36 } = {}): BufferGeometry {
  const inside = line.slice(1).reverse().map(([r, y]): V2 => [Math.max(0, r - wall), Math.max(y, line[0]![1] + wall * 1.4)]), [r, y] = line.at(-1)!;
  return kit.lathe([[0, line[0]![1]], ...line, [r + wall * 0.7, y + wall * 0.4], [r + wall * 0.2, y + wall * 1.3], ...inside, [0, line[0]![1] + wall * 1.5]], { segments, bevel: 0, crease: 38 });
}
const DEEP: readonly V2[] = [[0.42, 0], [0.45, 0.07], [0.62, 0.12], [0.8, 0.34], [0.9, 0.62], [0.96, 0.88], [1, 1]];
export const bowlLine = (r: number, h: number): V2[] => DEEP.map(([a, b]) => [a * r, b * h]);
/** Brühe mit Rübenstücken, Spiegel auf der Höhe `y` */
export function broth(kit: Kit, r: number, y: number, seed: string, count = 9): Goods {
  const random = kit.rng(seed), top = own(kit.paint(kit.lathe([[r, y - 0.001], [r * 0.93, y + 0.0004], [r * 0.7, y + 0.0003], [r * 0.46, y + 0.0002], [r * 0.22, y + 0.0001], [0, y]], { segments: 28, bevel: 0, crease: 80 }), { tone: -0.35, dirt: 0.1 }));
  const bits = Array.from({ length: count }, (_, i) => { const a = i * 2.4 + random(), q = r * 0.8 * Math.sqrt((i + 0.6) / count), s = 0.009 + random() * 0.006; return own(kit.paint(kit.place(kit.bevelBox(s * 1.5, s, s * 1.1, { bevel: s * 0.22, segments: 1, rim: 0 }), { at: [Math.cos(a) * q, y + s * 0.12, Math.sin(a) * q], rotate: [random() * 40 - 20, random() * 180, random() * 40 - 20] }), { tone: 0.35 + random() * 0.4, dirt: 0.1 })); });
  return { papier: [top, ...bits] };
}
/** Löffel entlang X, die Laffe links */
export function spoon(kit: Kit, long = 0.17): BufferGeometry {
  const half = long / 2, cup = kit.deform(kit.lathe([[0, 0], [0.012, 0.0022], [0.018, 0.0062], [0.0187, 0.0072], [0.0172, 0.0068], [0.0112, 0.0034], [0, 0.0014]], { segments: 18, bevel: 0, crease: 50 }), (p) => { p.x = p.x * 1.36 - half + 0.024; });
  const stem = kit.tube([[-half + 0.046, 0.0066, 0], [-half + 0.066, 0.0098, 0], [0, 0.0082, 0], [half - 0.02, 0.0048, 0], [half, 0.0052, 0]], 0.0024, { radial: 7, bend: 0.02, taper: (t) => 1 + 0.9 * Math.max(0, t - 0.7) });
  return own(kit.paintWear(kit.paint(kit.merge(cup, stem), { tone: -0.15, dirt: 0.2 }), { amount: 0.7, radius: 0.004 }));
}
/** Schale mit Suppe und Löffel. Die `nr` gibt Farbe und Rübenstücke vor: Auf dem Wagen und am Nachttisch ist es dieselbe. */
export function serving(kit: Kit, nr: string, turn: number, cutlery = true): Goods {
  const shell = enamel(kit, vessel(kit, bowlLine(0.07, 0.05), { wall: 0.0022, segments: 34 }), { rim: 0.0492, seed: Number(nr) });
  return put(kit, stack({ stein: [shell] }, broth(kit, 0.063, 0.033, `schale/${nr}`, 7), cutlery ? { "eisen-matt": [kit.place(spoon(kit), { at: [0.045, 0.029, 0], rotate: [0, 0, 16] })] } : {}), { rotate: [0, turn, 0] });
}
/** Zusammengelegtes Leinen: je Stück drei Lagen mit rundem Bruch nach +Z */
export function folded(kit: Kit, { w, d, pieces, seed, thick = 0.017 }: { w: number; d: number; pieces: number; seed: string; thick?: number }): { goods: BufferGeometry[]; high: number } {
  const random = kit.rng(seed), out: BufferGeometry[] = []; let y = 0;
  for (let p = 0; p < pieces; p++) {
    const slip = (random() - 0.5) * 0.022, turn = (random() - 0.5) * 7, shade = random() * 0.22, wide = w * (0.92 + random() * 0.08), deep = d * (0.9 + random() * 0.1);
    for (let l = 0; l < 3; l++) {
      const t = thick * (0.88 + random() * 0.2), r = t / 2, line: V2[] = [[-deep / 2, 0], ...Array.from({ length: 5 }, (_, i): V2 => { const a = -Math.PI / 2 + (Math.PI * i) / 4; return [deep / 2 - r + Math.cos(a) * r, r + Math.sin(a) * r]; }), [-deep / 2, t]];
      const g = kit.deform(kit.refine(kit.place(kit.extrude(line, { depth: wide, bevel: 0, rim: 0, center: true }), { rotate: [0, -90, 0] }), 0.085), (q) => { const soft = kit.noise(q.x * 9 + p * 3, q.z * 9, l + p * 7) - 0.5, low = (q.x / wide) ** 2 * 4; q.y -= low * 0.0035 * (l + 1) - soft * 0.004; q.z += soft * 0.006 - l * 0.0025; });
      out.push(own(linen(kit, kit.place(g, { at: [slip, y, 0], rotate: [0, turn, 0] }), shade + 0.05 * l))); y += t * 0.94;
    }
  }
  return { goods: out, high: y };
}
/** Schräges rundes Bein von oben nach unten */
export const leg = (kit: Kit, a: V3, b: V3, r = 0.014): BufferGeometry => kit.tube([a, b], r, { radial: 9, taper: (t) => 1.1 - 0.3 * t });
