// Bausteine der Gangstücke: Bodenplatten, Gurtbogen mit Pfeilern und die Schwärze in der Tiefe. Gebaut um die Mitte einer Mündung,
// Wand bei z = 0, der Gang läuft nach −z. Alle drei Arten nehmen dieselben Teile und dieselben Töne.
import type { BufferGeometry } from "three";
import { block } from "../kit/doorway.ts";
import { KALK } from "../kit/kalk.ts";
import type { V2 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { ARCH, archOver, GROOVE, JAMB, WIDER } from "../kellerfluegel-huelle/measures.ts";
import { oneBrick } from "../kellerfluegel-huelle/stones.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";

/** Hier endet die Schwelle der Hülle, so tief reicht ein Gangstück, und so weit steckt der Boden links und rechts in der Tunnelwand */
export const GANG = { from: -JAMB - 0.03, to: -2.56, half: ARCH.half + WIDER + 0.02 } as const;
/** Innenkante der Gurtbögen: 4 cm enger als die Mündung, sonst stünden sie hinter deren Steinen */
export const GURT = { half: 0.61, deep: 0.2 } as const;
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
export const own = (g: BufferGeometry, uv?: "wall"): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true, ...(uv && { uv }) } });

/** Nach hinten wird alles schwarz, in jedem Gang gleich schnell */
export function fade(kit: Kit, g: BufferGeometry): BufferGeometry {
  const { userData } = g;
  return Object.assign(kit.paint(g, { tone: -1, dirt: 0.9, where: ([, , z]) => clamp((-z - 1.1) / 1.4) }), { userData: { ...userData, painted: true } });
}
/** Reihen von Platten zwischen zwei Tiefen auf der Höhe `y`. Die Fugen sind so breit wie im Raum davor. */
export function floor(kit: Kit, seed: string, [z0, z1]: V2, y = 0, [x0, x1]: V2 = [-GANG.half, GANG.half]): BufferGeometry[] {
  const random = kit.rng(seed), rows = Math.max(1, Math.round((z0 - z1) / 0.42)), deep = (z0 - z1) / rows, out: BufferGeometry[] = [];
  for (let i = 0; i < rows; i++) {
    const cut = x0 + (x1 - x0) * (i % 2 ? 0.36 + random() * 0.08 : 0.58 + random() * 0.08), z = z0 - deep * (i + 0.5);
    for (const [a, b] of [[x0, cut], [cut, x1]] as const) {
      const g = kit.place(block(b - a - 0.007, deep - 0.007, 0.05, 0.008 + random() * 0.004), { at: [(a + b) / 2, y - 0.05 + random() * 0.003, z], rotate: [-90, 0, 0] });
      out.push(kit.paint(g, { tone: -0.68 + (random() - 0.5) * 0.3, wear: 0.5 }));
    }
  }
  // Unterlage, damit man durch keine Fuge in den Grund sieht. Vorn reicht sie unter die Schwelle der Hülle.
  const bed = kit.place(kit.bevelBox(x1 - x0, 0.02, z0 - z1 + 0.04, { bevel: 0 }), { at: [(x0 + x1) / 2, y - 0.064, (z0 + z1) / 2 + 0.02] });
  return [...out, kit.paint(bed, { tone: -1, dirt: 0.3 })];
}
/** Die erste Reihe hinter der Mündung ist in allen Gangstücken dieselbe */
export const LANDING = -0.62;
export const landing = (kit: Kit): BufferGeometry[] => floor(kit, "keller-gang-schwelle", [GANG.from, LANDING]);

export type Gurt = { /** Vorderkante */ z: number; /** So weit liegt er tiefer als die Mündung */ drop?: number; /** Unterkante der Pfeiler */ foot?: number; seed: string; deep?: number };
/** Gurtbogen quer im Gang: gemauerte Fläche bis an die Tunnelwand, darin ein Bogen aus Ziegeln auf zwei Pfeilern aus Werkstein */
export function gurt(kit: Kit, { z, drop = 0, foot = 0, seed, deep = GURT.deep }: Gurt): Goods {
  const random = kit.rng(seed), { half } = GURT, spring = ARCH.spring - drop, inner = archOver({ half: half + 0.03, spring }, 0, 14), outer = archOver(ARCH, WIDER - 0.004, 14), ziegel: BufferGeometry[] = [], stein: BufferGeometry[] = [];
  const face = sheet(kit, [...outer, [outer.at(-1)![0], spring], ...[...inner].reverse(), [outer[0]![0], spring]], [], 0.3);
  ziegel.push(kit.paint(kit.place(face, { at: [0, 0, z - 0.03] }), { tone: -0.6, dirt: 0.35 }));
  const stones = 25, high = 0.12;
  for (let i = 0; i < stones; i++) {
    const a = (Math.PI * (i + 0.5)) / stones, r = half + high / 2 + random() * 0.006, wide = (Math.PI * half) / stones - 0.005;
    const g = kit.place(oneBrick(block(wide, high, deep + random() * 0.012, 0.007), wide, high, random), { at: [Math.cos(a) * r, spring + Math.sin(a) * r, z - deep], rotate: [0, 0, (a * 180) / Math.PI - 90] });
    ziegel.push(kit.paint(g, { tone: KALK.arch.tone - 0.3 + (random() - 0.5) * 0.4, dirt: 0.3, wear: 0.3 }));
  }
  for (const s of [-1, 1]) for (const [y0, y1] of courses(foot, spring)) {
    const wide = GANG.half - half + (random() - 0.5) * 0.008;
    stein.push(edge(kit, kit.paint(kit.place(kit.bevelBox(wide, y1 - y0 - 0.006, deep, { bevel: 0.01, segments: 1, rim: 0 }), { at: [s * (half + wide / 2), (y0 + y1) / 2, z - deep / 2 + random() * 0.006] }), { tone: -0.8 + random() * 0.35 })));
  }
  return { ziegel: ziegel.map((g) => own(g, "wall")), stein };
}
/** Schichten eines Pfeilers. Auf Handhöhe liegt eine Fuge, dort läuft die Rille der Tunnelwand aus. */
function courses(foot: number, spring: number): V2[] {
  const split = (a: number, b: number): V2[] => { const n = Math.max(1, Math.round((b - a) / 0.34)); return Array.from({ length: n }, (_, i): V2 => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]); };
  return spring > GROOVE.hi + 0.2 ? [...split(foot, GROOVE.lo), ...split(GROOVE.hi, spring)] : split(foot, spring);
}
/** Blanke Fasen wie an den Steinen der Mündung */
export const edge = (kit: Kit, g: BufferGeometry): BufferGeometry => own(kit.paint(g, { wear: 1, where: (p, [, , nz]) => (Math.abs(nz) > 0.2 && Math.abs(nz) < 0.93 ? Math.max(0, kit.noise(p[0] * 7, p[1] * 7, p[2] * 7) * 2.2 - 0.4) : 0) }));
export function gather(...all: Goods[]): Goods {
  const out: Goods = {};
  for (const goods of all) for (const [name, list] of Object.entries(goods)) (out[name as keyof Goods] ??= []).push(...list!);
  return out;
}
