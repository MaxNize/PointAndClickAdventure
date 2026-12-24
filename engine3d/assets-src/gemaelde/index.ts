// „Fluchtpunkt“: vergoldeter Rahmen an der Rückwand mit Marmorstufe davor, durch ihn steigt Lio in die Landschaft
// (`fluchtpunkt`). Die Hülle hat an dieser Stelle ein Loch (`PICTURE`).
import { defineAsset } from "../kit/index.ts";
import { OPENING } from "../fluchtpunkt/landschaft.ts";
import { CROWN, FRAME, REAR, STEP } from "./masse.ts";
import { frame } from "./rahmen.ts";

export default defineAsset({
  id: "gemaelde",
  budget: { triangles: 48000, size: [2 * STEP.wing, CROWN, STEP.front - REAR.back + 0.03], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0, ground: false });
    return kit.group(
      ...frame(kit),
      kit.hotspot("hotspot-gemaelde", kit.place(kit.bevelBox(FRAME.w, FRAME.top, 0.2, { bevel: 0 }), { at: [0, FRAME.top / 2, STEP.front - 0.1] })),
      // Von innen deckt dieser Klickkörper die Öffnung, von vorn liegt der andere davor.
      kit.hotspot("hotspot-rahmen-rueckseite", kit.place(kit.bevelBox(2 * OPENING.half, OPENING.top - OPENING.bottom, 0.06, { bevel: 0 }), { at: [0, FRAME.y, -0.12] })),
      kit.marker("anchor", "gemaelde-blick", [0, 2.2, 0], [0, 0, 1]),
    );
  },
});
