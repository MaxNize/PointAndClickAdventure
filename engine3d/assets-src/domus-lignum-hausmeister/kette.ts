// Maße des Mopps und seiner acht Ketten im Bezug von `prop_r`: +Y läuft den Stiel hinauf, die Faust sitzt bei 0.
import { Vector3 } from "three";

/** Unterkante der Klemme, sie deckt die Bindung des Besens. Ende des Reisigs. Mitte der Fransen, wo sie auf dem Boden liegen. */
export const MOP_AT = { clamp: -0.972, twigs: -1.084, floor: -1.118 } as const;
/** Ketten ringsum. `radius` und `down` je Gelenk und Spitze: Abstand vom Stiel und Strecke unter der Klemme */
export const CHAINS = { count: 8, radius: [0.036, 0.066, 0.074, 0.07], down: [0.012, 0.095, 0.18, 0.268] } as const;
export const chainBone = (chain: number, k: number) => `mopp_${chain}_${k}`;
export const ropeEnd = (chain: number, k: number): Vector3 => { const a = (chain / CHAINS.count) * 2 * Math.PI; return new Vector3(Math.cos(a) * CHAINS.radius[k], MOP_AT.clamp - CHAINS.down[k], Math.sin(a) * CHAINS.radius[k]); };

/** Weicher Übergang von 0 nach 1 */
export const between = (from: number, to: number, t: number) => { const c = Math.min(1, Math.max(0, (t - from) / (to - from))); return c * c * (3 - 2 * c); };
/** Bis zu vier Gelenke eines Punkts: zwei Nachbarketten, je zwei Glieder */
export function ropeWeights(angle: number, down: number): [bone: string, weight: number][] {
  const { count, down: at } = CHAINS, turn = (((angle / (2 * Math.PI)) * count) % count + count) % count, first = Math.floor(turn), side = turn - first, held = between(at[0] - 0.012, at[0] + 0.012, down);
  if (held < 1) return [["prop_r", 1 - held], [chainBone(first, 0), held * (1 - side)], [chainBone((first + 1) % count, 0), held * side]];
  const soft = 0.024, one = between(at[1] - soft, at[1] + soft, down), two = between(at[2] - soft, at[2] + soft, down), low = two > 0 ? 1 : 0, w = two > 0 ? two : one;
  return ([[first, 1 - side], [(first + 1) % count, side]] as const).flatMap(([c, s]): [string, number][] => [[chainBone(c, low), s * (1 - w)], [chainBone(c, low + 1), s * w]]);
}
