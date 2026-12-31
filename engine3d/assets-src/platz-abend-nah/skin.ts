// Haut der Hände: aus den Kapseln einer Hand wird eine weiche Form. Finger verschmelzen nur am Grundgelenk mit der Hand, sonst liegen sie
// aneinander und behalten ihre Kante.
import { Vector3 } from "three";
import { limbDistance, type Limb } from "../kit/figur/field.ts";
import type { Shape } from "../kit/shapes.ts";
import type { Group } from "./hand.ts";

const smooth = (a: number, b: number, t: number) => { const c = Math.min(1, Math.max(0, (t - a) / (b - a))); return c * c * (3 - 2 * c); };
const join = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
type Ball = { at: Vector3; r: number };
/** Kugel um alle Kapseln: Weit weg davon genügt der Abstand zu ihr. */
function around(limbs: readonly Limb[]): Ball {
  const at = new Vector3(); for (const l of limbs) at.add(l.a).add(l.b);
  at.divideScalar(limbs.length * 2);
  return { at, r: Math.max(...limbs.flatMap((l) => [l.a.distanceTo(at) + l.ra, l.b.distanceTo(at) + l.rb])) };
}
const melted = (limbs: readonly Limb[], p: Vector3) => { let d = 1; for (const l of limbs) d = join(d, limbDistance(l, p), l.k); return d; };

/** Nagel: flache Platte mit einer Rinne ringsum, als Höhe über der Haut */
function nailAt({ nail }: Group, p: Vector3, off: Vector3, side: Vector3): number {
  if (!nail || p.distanceToSquared(nail.at) > (nail.long * 3) ** 2) return 0;
  off.subVectors(p, nail.at);
  if (off.dot(nail.up) < -nail.wide * 0.9) return 0;
  const s = off.dot(nail.dir), w = off.dot(side.crossVectors(nail.dir, nail.up)) / nail.wide, edge = Math.max(Math.abs(w) - 1, (Math.abs(s) - nail.long * (1 - 0.25 * w * w)) / nail.wide) * nail.wide;
  return 0.00025 * smooth(0.0002, -0.0005, edge) - 0.0004 * Math.exp(-((edge / 0.0007) ** 2));
}

/** Weiche Form einer Hand */
export function skinShape(groups: readonly Group[]): Shape {
  const list = groups.map((g) => ({ g, root: g.limbs[0]!.a, ball: around(g.limbs) })), p = new Vector3(), off = new Vector3(), side = new Vector3();
  return (x, y, z) => {
    p.set(x, y, z);
    let d = Infinity;
    for (const { g, root, ball } of list) {
      const least = p.distanceTo(ball.at) - ball.r;
      if (least > Math.min(d, 0.012) + 0.01) { d = Math.min(d, least); continue; }
      const own = melted(g.limbs, p) - nailAt(g, p, off, side), k = 0.0008 + 0.0065 * smooth(0.024, 0.008, p.distanceTo(root));
      d = d === Infinity ? own : join(d, own, k);
    }
    return d;
  };
}
