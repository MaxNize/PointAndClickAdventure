// Zweites festes Modell nach einer Figur am Abendplatz (`part:figur-2`). Ursprung am Boden wie bei der Figur.
import { defineAsset } from "../kit/index.ts";
import { cast } from "../platz-abend-figur-1/cast.ts";
import { CASTS, STILL, template } from "./figur.ts";

export default defineAsset({
  id: "platz-abend-figur-2",
  budget: { triangles: 46000, size: [0.43, 1.63, 0.6], tolerance: 0.1 },
  async build(kit) {
    kit.ambient({ detail: 0, distance: 0.18, dirt: 0.12, wall: false });
    return kit.group(kit.part("figur-2", kit.mesh(await cast(kit, await template(), STILL, CASTS), "gold")));
  },
});
