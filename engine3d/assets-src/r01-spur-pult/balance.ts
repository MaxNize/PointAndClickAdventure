// Handwaage aus Messing auf einem gedrechselten Fuß: Balken und Schalen wie an der großen Waage aus Alchemie-Techniken, nur leer und im Lot.
import type { Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { balken } from "../waage/balken.ts";
import { ARM, HANG, PAN } from "../waage/masse.ts";

/** Drehpunkt des Balkens über der Standfläche. Die Schalen schweben 2 cm darüber. */
const HIGH = HANG + 0.022;
/** Umriss der Waage von vorn, x und Höhe, für ihren Schatten */
export const FRONT = { high: HIGH, arm: ARM, hang: HANG, pan: PAN, foot: 0.062 } as const;

export function balance(kit: Kit): Object3D[] {
  const line: V2[] = [[0, 0], [0.06, 0], [0.062, 0.005], [0.054, 0.012], [0.03, 0.019], [0.014, 0.034], [0.0175, 0.044], [0.012, 0.054], [0.0085, 0.08], [0.0075, 0.17], [0.013, 0.18], [0.0075, 0.19], [0.0068, HIGH - 0.05], [0.0125, HIGH - 0.034], [0, HIGH - 0.032]];
  const fork = [-0.0185, 0.0125].map((z) => kit.place(kit.extrude([[-0.011, 0], [0.011, 0], [0.008, 0.045], [0, 0.052], [-0.008, 0.045]], { depth: 0.006, bevel: 0.001, segments: 1, rim: 0 }), { at: [0, HIGH - 0.036, z] }));
  return [kit.mesh(cast(kit.merge(kit.lathe(line, { segments: 30 }), ...fork), { wear: 0.6, dirt: 0.3 }), "messing"), balken(kit, [0, HIGH, 0], [], [])];
}
