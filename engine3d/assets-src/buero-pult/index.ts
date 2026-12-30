// Pult im Büro von Ordo Cera, das hellste Ding im Raum. Ursprung: Bodenmitte, vorn ist +Z. Die Teile `pult-…` sind die Beweise, die Vita
// hinlegt, die Kerze zum Siegeln brennt immer.
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { shelve } from "../kit/stores.ts";
import { DEEP, desk, pad, TOP, WIDE } from "./desk.ts";
import { evidence } from "./evidence.ts";
import { flame, FLAME, writingSet } from "./set.ts";

export default defineAsset({
  id: "buero-pult",
  budget: { triangles: 34000, size: [WIDE, 0.97, DEEP], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.16, growth: 0.04, detail: 0.05, ground: true, wall: false });
    return kit.group(
      ...shelve(kit, desk(kit)), finer(kit, "leder", 3.4, ...shelve(kit, pad(kit))), finer(kit, "schreibzeug", 3, ...shelve(kit, writingSet(kit))), flame(kit), ...evidence(kit),
      kit.marker("anchor", "siegelkerze", FLAME),
      kit.hotspot("hotspot-pult", kit.place(kit.bevelBox(WIDE, TOP, DEEP, { bevel: 0, rim: 0 }), { at: [0, TOP / 2, 0] })),
    );
  },
});
