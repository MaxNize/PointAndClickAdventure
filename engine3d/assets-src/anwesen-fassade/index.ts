// Fassade des Anwesens, vorerst nur in ihren Maßen: eine schwarze Front mit zwanzig gleichen Fenstern und Schnee davor. Sie steht im Raum des
// Salons bei z = −30 und ist nur in der Sequenz `s3w20-fassade` zu sehen (Signal `aussen` in `dinge.json`). Ursprung: Mitte der Front am Boden.
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";

/** Fensterachsen und Mitten der drei Geschosse. In der Mitte unten sitzt die Tür. */
export const AXES = [-10, -7, -4, 0, 4, 7, 10] as const, FLOORS = [2.2, 5, 7.6] as const;

export default defineAsset({
  id: "anwesen-fassade",
  budget: { triangles: 6000, size: [60, 9.6, 30], tolerance: 1 },
  build(kit) {
    const block = (size: V3, at: V3) => kit.place(kit.bevelBox(...size, { bevel: 0 }), { at }), windows = AXES.flatMap((x) => FLOORS.filter((y) => x !== 0 || y > FLOORS[0]).map((y) => block([1.1, 1.7, 0.1], [x, y, 0.33])));
    return kit.group(kit.part("anwesen-aussen",
      kit.mesh(kit.merge([block([24, 9, 0.6], [0, 4.5, 0]), block([25, 0.6, 1], [0, 9.2, 0]), block([1.8, 3, 0.2], [0, 1.5, 0.35])]), "holz-dunkel", { castShadow: false }),
      kit.mesh(kit.refine(block([60, 0.1, 30], [0, -0.05, 12]), 6), "wasser-schnee", { castShadow: false }), kit.mesh(kit.merge(windows), "leuchten-flamme", { castShadow: false })));
  },
});
