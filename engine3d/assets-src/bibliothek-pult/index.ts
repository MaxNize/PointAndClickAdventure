// Fabulas Pult in der Bibliothek. Ursprung: Bodenmitte, vorn ist +Z, dort steht Vita. Das Buch und seine Seite sind eigene Knoten
// (`pivot:buch`, `pivot:seite`), der Ablauf steht in world3d/bibliothek/pult.json.
import { defineAsset } from "../kit/index.ts";
import { shelve } from "../kit/stores.ts";
import { block, leaf } from "./book.ts";
import { things, timber, TOP } from "./desk.ts";

export default defineAsset({
  id: "bibliothek-pult",
  budget: { triangles: 45000, size: [2.05, 1.04, 0.82], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.1, ground: true, wall: false });
    return kit.group(
      kit.mesh(kit.merge(timber(kit)), "holz-dunkel"), ...shelve(kit, things(kit)),
      kit.pivot("buch", [0.395, TOP, -0.05], ...block(kit), leaf(kit)),
      kit.hotspot("hotspot-pult", kit.place(kit.bevelBox(2.1, 0.84, 0.86, { bevel: 0, rim: 0 }), { at: [0, 0.42, 0] })),
    );
  },
});
