// Blank gelaufene Stelle auf einer Platte des Platzes: eine flache Linse, am Rand so dunkel wie der Boden, sodass keine Kante zu sehen ist.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";

/** Die Platte darunter: Höhe der Oberseite, Ton und Schmutz, wie platz-huelle sie verlegt */
export type Ground = { y: number; tone: number; dirt: number };
export type Worn = { /** Mitte und halbe Ausdehnung */ at: readonly [number, number]; size: readonly [number, number]; ground: Ground; /** wie hell die Mitte ist */ bright?: number };

const step = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function wornStone(kit: Kit, seed: string, { at, size: [wide, deep], ground, bright = 0 }: Worn): BufferGeometry {
  const shift = kit.rng(seed)() * 40, rings = [0, 0.15, 0.3, 0.45, 0.6, 0.72, 0.82, 0.9, 0.96, 1];
  const outline = (a: number) => 0.9 + 0.22 * (kit.noise(Math.cos(a) * 1.4 + shift, Math.sin(a) * 1.4, 1) - 0.5) + 0.1 * (kit.noise(Math.cos(a) * 4 + shift, Math.sin(a) * 4, 2) - 0.5);
  // Innen eine Spur tiefer als am Wulst, außen taucht die Linse unter die Platte
  const lens = kit.deform(kit.lathe([...rings.map((r): [number, number] => [r, 0]), [0, -1]], { segments: 44, bevel: 0 }), (p) => {
    if (p.y < -0.5) { p.set(at[0], ground.y - 0.004, at[1]); return; }
    const r = Math.hypot(p.x, p.z), k = outline(Math.atan2(p.x, p.z));
    p.set(at[0] + p.x * wide * k, ground.y + 0.0048 * step(1, 0.7, r) - 0.0022 * step(0.7, 0, r) - 0.0012 * step(0.88, 1, r), at[1] + p.z * deep * k);
  });
  const inside = (x: number, z: number) => { const u = (x - at[0]) / wide, v = (z - at[1]) / deep; return step(0.95, 0.35, Math.hypot(u, v) / outline(Math.atan2(u, v))); };
  kit.paint(lens, { tone: ground.tone, dirt: ground.dirt, wear: 0 });
  kit.paint(lens, { tone: bright, dirt: 0, wear: 0.15, where: ([x, , z]) => inside(x, z) * (0.7 + 0.3 * kit.noise(x * 5 + shift, z * 5, 3)) });
  lens.userData.painted = true;
  return lens;
}
