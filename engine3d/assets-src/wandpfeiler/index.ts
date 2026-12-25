// Fünf Wandpfeiler mit den Ahnen von Silber bis Zinn. Ursprung: Raummitte am Fuß der Rückwand.
import { defineAsset } from "../kit/index.ts";
import { shelve, stack } from "../kit/stores.ts";
import { METALS, PILLAR, ROOM } from "../korridor-huelle/measures.ts";
import { wallPillar } from "./pillar.ts";

export default defineAsset({
  id: "wandpfeiler",
  budget: { triangles: 62000, size: [8.32, 5, 2.4], tolerance: 0.2 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.04, detail: 0.15 });
    return kit.group(...shelve(kit, stack(...METALS.wall.map((metal, i) => wallPillar(kit, PILLAR.x[i] - ROOM.middle, metal)))));
  },
});
