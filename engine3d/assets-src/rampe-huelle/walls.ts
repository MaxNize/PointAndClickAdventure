// Mauerwerk des Ausgangs: Quader in Lagen, Öffnungen bleiben frei. Alles aus dunklem `putz` wie an den Toren (tore-huelle/masonry.ts).
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { slab } from "../lehrsaal-huelle/slab.ts";

export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
export const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
export type Gap = { from: number; to: number; high: number };
export type Courses = { from: number; to: number; high: number; low?: number; gaps?: readonly Gap[]; seed: string; course?: number; stone?: number; tone?: number };

/** Was von `a` bis `b` außerhalb der Öffnungen liegt */
function besides(a: number, b: number, y: number, gaps: readonly Gap[]): V2[] {
  return gaps.filter((gap) => y < gap.high - 0.01).reduce<V2[]>((parts, gap) => parts.flatMap(([p, q]): V2[] => (p < gap.to && q > gap.from ? [[p, Math.min(q, gap.from)], [Math.max(p, gap.to), q]] : [[p, q]])), [[a, b]]).filter(([p, q]) => q - p > 0.05);
}

/** Lagen aus Quadern, Vorderseite bei z 0. Jeder Stein steht ein wenig anders vor, unten sind sie nass und dunkel. */
export function courses(kit: Kit, { from, to, high, low = 0, gaps = [], seed, course = 0.35, stone = 0.7, tone = -0.75 }: Courses): BufferGeometry[] {
  const roll = kit.rng(`lagen-${seed}`), out: BufferGeometry[] = [], rows = Math.round((high - low) / course), h = (high - low) / rows;
  for (let r = 0; r < rows; r++) for (let x = from - (r % 2) * stone * 0.45, y = low + r * h; x < to - 0.02;) {
    const w = stone * (0.7 + 0.65 * roll()), out3 = 0.026 * roll(), own1 = tone + 0.3 * roll(), dirt = 0.15 + 0.5 * roll();
    // Ein Sturz liegt über jeder Öffnung, deshalb gilt die Unterkante der Lage.
    for (const [a, b] of besides(Math.max(from, x), Math.min(to, x + w), y, gaps)) {
      const g = kit.place(slab(kit, b - a - 0.012, h - 0.012, 0.1, { bevel: 0.014, rows: 2 }), { at: [(a + b) / 2, y + h / 2, out3 - 0.05] });
      out.push(own(kit.paint(kit.paint(g, { tone: own1, dirt, wear: 0.05 }), { tone: -1, dirt: 0.8, where: ([, v]) => Math.max(0, 1 - (v - low) / 0.6) * 0.8 })));
    }
    x += w;
  }
  return out;
}

/** Dichter Kern mit Öffnungen, vorn bei `z`, `deep` dick. Er wirft den Schatten und schließt alle Fugen. */
export function core(kit: Kit, outline: V2[], holes: V2[][], z: number, deep: number): BufferGeometry {
  return own(kit.paint(kit.refine(kit.place(kit.extrude({ outline, holes: holes.map((h) => [...h].reverse()) }, { depth: deep, bevel: 0, rim: 0 }), { at: [0, 0, z - deep] }), 0.6), { tone: -1, dirt: 0.9 }));
}
export const block = (kit: Kit, size: V3, at: V3, tone = -0.7, bevel = 0.02): BufferGeometry => own(kit.paint(kit.place(kit.bevelBox(...size, { bevel, segments: 1, rim: 0 }), { at }), { tone, dirt: 0.4 }));
