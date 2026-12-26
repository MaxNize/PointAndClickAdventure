// Stein im Lehrsaal: Platten um den Ofen, Rauchfang darüber, Bögen der Nischen, Gewände der Tür, Füße der Ständer.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { HEARTH, NICHE, POST } from "./measures.ts";
import { slab } from "./slab.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const block = (kit: Kit, size: V3, at: V3, tone: number, bevel = 0.01) => kit.paint(kit.place(kit.bevelBox(...size, { bevel, segments: 1, rim: 0 }), { at }), { tone, wear: 0.15 });

/** Ziegel, von dem man nur die Vorderseite sieht, um y gedreht */
const brick = (kit: Kit, w: number, h: number, d: number, at: V3, turn: number, tone: number) => kit.paint(kit.place(slab(kit, w, h, d, { bevel: 0.007 }), { at, rotate: [0, turn, 0] }), { tone, wear: 0.15 });

/** Platten um Ofen und Kessel: rußig, mit Kalkringen und einem Aschekranz vor der Ofenklappe */
export function hearth(kit: Kit): BufferGeometry[] {
  const random = kit.rng("platten-ofen"), out: BufferGeometry[] = [], size = 0.5, { noise } = kit;
  for (let row = 0; row * size < HEARTH.z + 0.3; row++) for (let x = -0.3 - (row % 2) * 0.24; x < HEARTH.x;) {
    const w = Math.min(size * (0.85 + random() * 0.5), HEARTH.x - x), z = HEARTH.z - (row + 0.5) * size;
    if (w > 0.05) {
      const g = kit.refine(kit.place(slab(kit, w - 0.008, size - 0.008, 0.05, { bevel: 0.008, rows: 2 }), { rotate: [-90, 0, 0] }), 0.24);
      const o = kit.paint(kit.place(g, { at: [x + w / 2, -0.025 - random() * 0.004, z], rotate: [(random() - 0.5) * 0.5, 0, (random() - 0.5) * 0.5] }), { tone: -0.35 + random() * 0.6, wear: 0.12 });
      kit.paint(o, { dirt: 0.55, where: ([u, , v]) => Math.max(0, 1 - Math.abs(Math.hypot(u - 2.35, v - 2.1) - 0.62) / 0.06) * noise(u * 8, 3, v * 8) });
      kit.paint(o, { dirt: 0.5, where: ([u, , v]) => Math.max(0, 1 - Math.hypot(u - 1.05, (v - 1.65) * 0.8) / 0.42) * noise(u * 11, 5, v * 11) });
      out.push(own(kit.paint(o, { tone: -0.9, where: ([u, , v]) => Math.max(0, 1 - Math.hypot(u - 0.7, v - 1.65) / 1.1, 1 - Math.hypot(u - 2.35, v - 2.1) / 0.55) * (0.5 + 0.6 * noise(u * 4, 1, v * 4)) })));
    }
    x += w;
  }
  return out;
}
/** Rauchfang aus Ziegeln über dem Ofen, unten auf Kragsteinen, oben in der Decke. Er steht vor der linken Wand. */
export function chimney(kit: Kit): BufferGeometry[] {
  const random = kit.rng("rauchfang"), out: BufferGeometry[] = [], z0 = 1.2, z1 = 2.1, h = 0.085, low = 2.72;
  for (const z of [z0 + 0.12, z1 - 0.12]) for (const [i, d] of [0.16, 0.3, 0.44].entries()) out.push(block(kit, [d, 0.1, 0.17], [d / 2 - 0.02, low - 0.28 + i * 0.1, z], -0.3 + random() * 0.3, 0.02));
  out.push(block(kit, [0.58, 0.1, z1 - z0 + 0.1], [0.27, low + 0.05, (z0 + z1) / 2], -0.15, 0.02));
  for (let y = low + 0.1, r = 0; y < 5.62; y += h, r++) {
    const deep = Math.max(0.36, 0.5 - r * 0.014), side = Math.min(0.13, r * 0.012), a = z0 + side, b = z1 - side, n = 4, w = (b - a) / n, shift = (r % 2) * 0.5;
    const soot = Math.max(-0.9, 0.55 - Math.max(0, 1 - (y - low) / 0.9) * 1.2);
    for (let i = 0; i <= n; i++) {
      const from = Math.max(a, a + (i - shift) * w), to = Math.min(b, a + (i + 1 - shift) * w);
      if (to - from > 0.03) out.push(brick(kit, to - from - 0.009, h - 0.009, 0.11, [deep - 0.055 + random() * 0.006, y + h / 2, (from + to) / 2], 90, soot + (random() - 0.5) * 0.7));
    }
    for (const [z, s] of [[a + 0.05, -1], [b - 0.05, 1]] as const) for (let x = -0.05 + (r % 2) * 0.1; x < deep - 0.1; x += 0.22) out.push(brick(kit, Math.min(0.211, deep - 0.1 - x), h - 0.009, 0.1, [x + Math.min(0.211, deep - 0.1 - x) / 2, y + h / 2, z], s < 0 ? 180 : 0, soot + (random() - 0.5) * 0.7));
  }
  return out;
}
/** Mörtel hinter den Ziegeln, eine Spur zurück */
export const mortar = (kit: Kit): BufferGeometry => own(kit.paint(kit.place(kit.bevelBox(0.36, 2.9, 0.66, { bevel: 0 }), { at: [0.16, 4.25, 1.65] }), { tone: -0.9, dirt: 0.2 }));

/** Bogen und Gewände einer Nische in der Ansicht ihrer Wand */
export function nicheStones(kit: Kit, x: number, seed: number): BufferGeometry[] {
  const random = kit.rng(`nische-${seed}`), { half, low, spring } = NICHE, n = 9, out: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const t0 = (Math.PI * i) / n + 0.006, t1 = (Math.PI * (i + 1)) / n - 0.006, far = half + (i === 4 ? 0.19 : 0.13), on = (t: number, r: number): V2 => [x + Math.cos(t) * r, spring + Math.sin(t) * r], m = (t0 + t1) / 2;
    out.push(kit.paint(kit.place(kit.extrude([on(t0, far), on(m, far), on(t1, far), on(t1, half), on(m, half), on(t0, half)], { depth: 0.06 + random() * 0.012, bevel: 0.009, segments: 1, rim: 0 }), { at: [0, 0, -0.02] }), { tone: -0.3 + random() * 0.6, wear: 0.15 }));
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const h = (spring - low) / 3, w = i % 2 ? 0.17 : 0.12; out.push(block(kit, [w, h - 0.006, 0.07], [x + s * (half + w / 2), low + h * (i + 0.5), 0.012], -0.3 + random() * 0.5)); }
  out.push(block(kit, [half * 2 + 0.36, 0.07, 0.16], [x, low - 0.035, 0.02], 0, 0.014));
  return out;
}
export const feet = (kit: Kit): BufferGeometry[] => POST.x.flatMap((x, i) => [block(kit, [POST.w + 0.08, 0.2, POST.d + 0.07], [x, 0.1, POST.d / 2 + 0.015], -0.3 + (i % 2) * 0.25, 0.016), block(kit, [POST.w + 0.03, 0.05, POST.d + 0.04], [x, 0.225, POST.d / 2 + 0.005], -0.1, 0.014)]);
