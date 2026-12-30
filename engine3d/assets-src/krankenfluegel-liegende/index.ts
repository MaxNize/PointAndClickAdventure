// Schlafende unter ihren Decken, nur nachts zu sehen: vier Hügel aus demselben Tuch wie das Bettzeug, auf dem Kissen ein dunkler
// Haarschopf ohne Gesicht. Raumfest wie die Hülle, Ursprung = Ecke hinten links.
import { defineAsset } from "../kit/index.ts";
import { cover, linen, type Sleeper } from "../krankenfluegel-bett-1/bedding.ts";
import { sleeperHead } from "../krankenfluegel-bett-1/sleeper.ts";
import { BED } from "../krankenfluegel-huelle/measures.ts";

const WHO: readonly (Sleeper & { bed: number })[] = [{ bed: 1, side: 1, seed: 1 }, { bed: 3, side: -1, seed: 3 }, { bed: 4, side: 0, seed: 4 }, { bed: 6, side: 1, seed: 6 }];

export default defineAsset({
  id: "krankenfluegel-liegende",
  budget: { triangles: 40000, size: [8.5, 0.6, 1.6], tolerance: 0.25 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.05, detail: 0.05, ground: false, wall: false });
    return kit.group(kit.part("liegende", ...WHO.map(({ bed, ...sleeper }) => kit.pivot(`schlaf-${bed}`, [BED.x[bed - 1], 0, BED.z], kit.mesh(linen(kit, cover(kit, { from: -0.62, to: 0.885, hang: 0.26, lift: 0.066, seed: bed + 20, creased: 1.7, sleeper })), "stein"), kit.mesh(kit.merge(sleeperHead(kit, sleeper)), "figur")))));
  },
});
