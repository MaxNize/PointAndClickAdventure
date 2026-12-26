// Bankblock rechts, Reihe 2 im Lehrsaal. Inhalt und Spuren: `bank-links-1/blocks.ts`, Bauart: `kit/benches.ts`.
import { block } from "../bank-links-1/blocks.ts";
import { DESK } from "../kit/benches.ts";
import { defineAsset } from "../kit/index.ts";
import { shelve } from "../kit/stores.ts";

export default defineAsset({
  id: "bank-rechts-2",
  budget: { triangles: 40000, size: [3.3, DESK.top + 0.06, 1.17], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.22, dirt: 0.25, wall: false, growth: 0.05 });
    return kit.group(...shelve(kit, block(kit, "rechts-2")));
  },
});
