// „Fluchtpunkt“ von innen: 40 m gemalte Landschaft hinter dem Rahmen `gemaelde`, Ursprung wie dort (Wand unter der Bildmitte).
// Lio geht auf dem Weg hinein. Von vorn hält man sie für Leinwand, beim Drehen schaut man um die Pappeln herum.
import { defineAsset } from "../kit/index.ts";
import { BACK, GROUND, landscape, WALKERS } from "./landschaft.ts";

export default defineAsset({
  id: "fluchtpunkt",
  budget: { triangles: 62500, size: [2 * BACK.side, BACK.top - GROUND + 0.3, -BACK.z], tolerance: 0.4 },
  build(kit) {
    // Der dritte Wanderer bleibt unerreichbar und hat deshalb keinen Klickkörper.
    const walkers = ["hotspot-wanderer-vorn", "hotspot-wanderer-mitte"].map((name, i) => kit.hotspot(name, kit.place(kit.bevelBox(0.6, 1.8, 0.5, { bevel: 0 }), { at: [WALKERS[i].x, GROUND + 0.9, -WALKERS[i].d] })));
    return kit.group(kit.pivot("landschaft", [0, 0, 0], kit.mesh(landscape(kit), "bild", { castShadow: false })), ...walkers);
  },
});
