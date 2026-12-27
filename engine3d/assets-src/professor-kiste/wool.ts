// Holzwolle: flache, gelockte Späne. Für die Packkiste und die Fundorte neben ihr.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type Nest = { count: number; /** Halbe Breite und Tiefe der Ausdehnung, Höhe in der Mitte */ x: number; z: number; high: number; curl?: number };
/** Locken in einem flachen Haufen um den Ursprung, unten bei y = 0. Der Zufall kommt von außen, damit zwei Haufen gleich sein können. */
export function wool(kit: Kit, random: () => number, { count, x, z, high, curl = 0.032 }: Nest): BufferGeometry {
  return kit.merge(Array.from({ length: count }, () => {
    const a = random() * Math.PI * 2, far = Math.sqrt(random()) * 0.86, top = high * (1 - far * far * 0.75), at: V3 = [Math.cos(a) * far * x, 0, Math.sin(a) * far * z];
    const r = curl * (0.55 + random() * 0.7), turn = random() * 6.3, tilt = (random() - 0.5) * 1.5, rounds = 0.7 + random() * 0.8, base = 0.004 + random() * top, slip = (random() - 0.5) * curl * 1.6;
    const line = Array.from({ length: 9 }, (_, i): V3 => { const t = (i / 8) * rounds * Math.PI * 2, u = Math.cos(t) * r + slip * (i / 8), v = Math.sin(t) * r; return [at[0] + u * Math.cos(turn) - v * Math.sin(turn), Math.max(0.003, base + v * Math.sin(tilt) + 0.006 * Math.sin(t * 2)), at[2] + u * Math.sin(turn) + v * Math.cos(turn) * Math.cos(tilt)]; });
    const strip = kit.tube(line, 0.0035, { profile: [[-0.0045, -0.0008], [0.0045, -0.0008], [0.0045, 0.0008], [-0.0045, 0.0008]], normal: [0, 1, 0] });
    strip.userData.painted = true;
    return kit.paint(strip, { tone: 0.15 + random() * 0.75, dirt: random() * 0.15 });
  }));
}
