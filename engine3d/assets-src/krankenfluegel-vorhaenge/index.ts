// Leinenvorhänge vor den drei Fenstern, offen und zugezogen. Raumfest wie die Hülle, Ursprung = Ecke hinten links.
import { defineAsset } from "../kit/index.ts";
import { WINDOW } from "../krankenfluegel-huelle/measures.ts";
import { drawn, lining } from "./drawn.ts";
import { bundle, cord, rod } from "./open.ts";

export default defineAsset({
  id: "krankenfluegel-vorhaenge",
  budget: { triangles: 74000, size: [8.3, 3.45, 0.3], tolerance: 0.4 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.05, detail: 0.05, ground: false, wall: false });
    const sides = WINDOW.x.flatMap((x, i) => ([-1, 1] as const).map((s, k) => ({ x, s, seed: i * 2 + k + 1 })));
    return kit.group(
      kit.mesh(kit.merge(rod(kit)), "gusseisen", { castShadow: false }),
      kit.part("vorhang-offen", kit.mesh(kit.merge(sides.map(({ x, s, seed }) => bundle(kit, x, s, seed))), "stein"), kit.mesh(kit.merge(sides.map(({ x, s }) => cord(kit, x, s))), "papier", { castShadow: false })),
      kit.part("vorhang-zu", kit.mesh(kit.merge(drawn(kit)), "bild"), kit.mesh(kit.merge(lining(kit)), "holz-dunkel")),
    );
  },
});
