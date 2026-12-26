// Bankblock links, Reihe 1 im Lehrsaal. Inhalt und Spuren: `bank-links-1/blocks.ts`, Bauart: `kit/benches.ts`.
import { block } from "./blocks.ts";
import { DESK } from "../kit/benches.ts";
import { defineAsset } from "../kit/index.ts";
import { shelve } from "../kit/stores.ts";

export default defineAsset({
  id: "bank-links-1",
  budget: { triangles: 32000, size: [3.5, DESK.top + 0.06, 1.17], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.22, dirt: 0.25, wall: false, growth: 0.05 });
    return kit.group(...shelve(kit, block(kit, "links-1")), kit.hotspot("hotspot-platz", kit.place(kit.bevelBox(0.36, 0.05, 0.34, { bevel: 0 }), { at: [1.53, 0.815, 0] })));
  },
});
