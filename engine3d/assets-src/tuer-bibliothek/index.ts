// Tür zwischen Lehrgang (vorn, +Z) und Bibliothek: hoch, schmal und still. Gepolstertes Blatt, die Klinke steckt in Filz.
// Ursprung: Mitte der Schwelle in der Wand des Gangs.
import { DOORWAY, doorTargets, leafPivot, pintle } from "../kit/doorway.ts";
import { behind, doorstep, framed, meshes, type Opening } from "../kit/doorframe.ts";
import { defineAsset } from "../kit/index.ts";
import { stack } from "../kit/stores.ts";
import { portal } from "./crown.ts";
import { BANDS, leaf } from "./leaf.ts";

const HOLE: Opening = { half: DOORWAY.half, high: DOORWAY.top, deep: 0.42 };

export default defineAsset({
  id: "tuer-bibliothek",
  budget: { triangles: 58000, size: [1.24, 2.92, 0.64], tolerance: 0.14 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.05, detail: 0.15, ground: true, wall: false });
    return kit.group(
      ...meshes(kit, stack(portal(kit, { name: true }), behind(kit, portal(kit, { name: false })), { "holz-dunkel": framed(kit, HOLE, 0), putz: [doorstep(kit, HOLE, 0.007)], messing: BANDS.map((y) => pintle(kit, 1, y, 0.13)) })),
      leafPivot(kit, "tuerblatt", 1, ...meshes(kit, leaf(kit))),
      ...doorTargets(kit, "hotspot-tuer-bibliothek", "hotspot-tuer-lehrgang"),
    );
  },
});
