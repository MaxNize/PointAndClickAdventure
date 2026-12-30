// Der Fels hinter den Bögen des Wachgangs, samt Graben davor. Raumfest. Größe, Ort und Risse stehen in plan.ts.
import { defineAsset } from "../kit/index.ts";
import { WATCH } from "./plan.ts";
import { rockOf } from "./rock.ts";
import { trench } from "./trench.ts";

export default defineAsset({
  id: "wachgang-fels",
  budget: { triangles: 95000, size: [25, 14, 11], tolerance: 2.5 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, { stone, glow, front } = rockOf(kit, WATCH), cracks = kit.mesh(glow, "leuchten-flamme", far);
    cracks.userData.glow = 0.8;
    return kit.group(
      kit.mesh(stone, "bild-fels", far), cracks, ...trench(kit, WATCH, front).map((g) => kit.mesh(g, "stein", far)),
      // Vor dem Fels und hinter den Fackeln, sonst finge er deren Klicks.
      kit.hotspot("hotspot-incendium", kit.place(kit.bevelBox(16.4, 5.6, 0.1, { bevel: 0, segments: 1 }), { at: [WATCH.x, 1.6, -0.5] })),
    );
  },
});
