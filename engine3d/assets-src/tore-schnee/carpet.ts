// Netz der Schneedecke: in der Gasse feiner als am Rand, denn dort liegen Spuren und Fugen.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { GUTTER, YARD } from "../tore-huelle/plan.ts";
import { coverAt } from "./cover.ts";
import { type Build, done, put } from "./drift.ts";
import { ease } from "./heights.ts";

/** Stellen von `from` bis `to`, `step` sagt die Maschenweite */
const ticks = (from: number, to: number, step: (v: number) => number): number[] => { const out = [from]; while (out.at(-1)! < to) out.push(Math.min(to, out.at(-1)! + step(out.at(-1)!))); return out; };
/** Unter dem Grund der Fugen ist nichts mehr zu sehen. */
const LEAST = -0.042;

export function carpet(kit: Kit): BufferGeometry {
  const xs = ticks(0, YARD.w, (x) => (x > 3.4 && x < 10.9 ? 0.034 : 0.075)), zs = ticks(GUTTER.front + 0.02, YARD.d + 0.8, () => 0.046), b: Build = { points: [], normals: [], colors: [], index: [] }, e = 0.018, high = (x: number, z: number) => coverAt(x, z, kit.noise);
  const heights = zs.map((z) => xs.map((x) => high(x, z))), known = new Map<number, number>();
  const corner = (i: number, k: number): number => {
    const key = k * xs.length + i, old = known.get(key);
    if (old !== undefined) return old;
    const x = xs[i]!, z = zs[k]!, y = heights[k]![i]!, dx = (high(x + e, z) - high(x - e, z)) / (2 * e), dz = (high(x, z + e) - high(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz);
    // Dünn heißt getreten und grau, mit dem Dreck der Steine. Dick heißt frisch und hell.
    const fresh = ease(-0.012, 0.03, y), foot = 1 - ease(0, 0.3, Math.min(x, YARD.w - x));
    const made = put(b, [x, y, z], [-dx / l, 1 / l, -dz / l], [0.45 + 0.55 * fresh - 0.4 * foot, 0.5 * (1 - fresh), 0.56 + 0.04 * fresh, 0.2 + 0.46 * fresh - 0.3 * foot]);
    known.set(key, made);
    return made;
  };
  for (let k = 0; k + 1 < zs.length; k++) for (let i = 0; i + 1 < xs.length; i++) {
    if (Math.max(heights[k]![i]!, heights[k + 1]![i]!, heights[k]![i + 1]!, heights[k + 1]![i + 1]!) < LEAST) continue;
    const [p, q, r, s] = [corner(i, k), corner(i, k + 1), corner(i + 1, k + 1), corner(i + 1, k)];
    b.index.push(p, q, r, p, r, s);
  }
  return done(b);
}
