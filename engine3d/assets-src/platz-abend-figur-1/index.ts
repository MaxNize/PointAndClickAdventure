// Erstes festes Modell nach einer Figur am Abendplatz (`part:figur-1`). Ursprung am Boden wie bei der Figur.
import { defineAsset } from "../kit/index.ts";
import { cast } from "./cast.ts";
import { CASTS, STILL, template } from "./figur.ts";

export default defineAsset({
  id: "platz-abend-figur-1",
  budget: { triangles: 58000, size: [0.6, 1.81, 0.37], tolerance: 0.1 },
  async build(kit) {
    kit.ambient({ detail: 0, distance: 0.18, dirt: 0.12, wall: false });
    return kit.group(kit.part("figur-1", kit.mesh(await cast(kit, await template(), STILL, CASTS), "gold")));
  },
});
