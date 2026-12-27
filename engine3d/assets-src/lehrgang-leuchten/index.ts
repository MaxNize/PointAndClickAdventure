// Zwei Laternen an den Deckenbalken des Lehrgangs. Sie brennen nur am Abend. Raumfest, Ursprung = Ecke hinten links.
import { defineAsset } from "../kit/index.ts";
import { cast } from "../kit/fittings.ts";
import type { V3 } from "../kit/solid.ts";
import { BEAM, PLATE } from "../lehrgang-huelle/measures.ts";
import { LANTERN, lantern } from "./lantern.ts";

/** Unterkante des Balkens und der Laternen. Köpfe und Kamerafahrten bleiben unter 1,6 m. */
const UNDER = PLATE.y + PLATE.h / 2 + 0.005, LOW = 2.56;
/** Unter welchem Balken, und wie weit von der Rückwand */
export const PLACES: readonly V3[] = [[BEAM.x[1], LOW, 1.72], [BEAM.x[3], LOW, 1.72]];

export default defineAsset({
  id: "lehrgang-leuchten",
  budget: { triangles: 6000, size: [3.65, 0.62, 0.28], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.12, ground: false, wall: false });
    const all = PLACES.map((at, i) => lantern(kit, at, i ? -14 : 9)), start = LOW + LANTERN.h + 0.012;
    const irons = PLACES.flatMap(([x, , z]) => [
      kit.chain({ path: [[x, start, z], [x, UNDER - 0.05, z]], length: 0.034 }),
      kit.tube([[x, UNDER + 0.01, z], [x, UNDER - 0.03, z], [x + 0.018, UNDER - 0.05, z], [x, UNDER - 0.066, z], [x - 0.014, UNDER - 0.052, z]], 0.005, { radial: 6, bend: 0.01 }),
      kit.place(kit.lathe([[0, 0], [0.034, 0], [0.034, 0.006], [0, 0.008]], { segments: 12, bevel: 0 }), { at: [x, UNDER - 0.006, z] }),
    ]);
    return kit.group(
      ...all.flatMap(({ body }) => body), kit.mesh(cast(kit.merge(irons), { wear: 0.5 }), "gusseisen"),
      kit.part("gang-laternen", ...all.map(({ flame }) => flame)),
    );
  },
});
