// Zahnrad-Spender: ein Kaugummiautomat für Zahnräder. Maße in layout.ts, Gehäuse in housing.ts, Werk und Clips in works.ts,
// Schüttung in pile.json (gerechnet von settle.ts). Riemenscheibe und Königsrad drehen über world3d/werkstatt/riemen.json.
import { defineAsset } from "../kit/index.ts";
import { heap, looseGear } from "./gears.ts";
import { bowlRest, housing } from "./housing.ts";
import { AXIS_Z, BOWL, CHUTE, DISC, GLOBE } from "./layout.ts";
import { clips, works } from "./works.ts";

export default defineAsset({
  id: "spender",
  budget: { triangles: 26000, size: [0.85, 1.42, 0.55] },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.2 });
    const loose = kit.part("kugel-raeder", kit.instances(looseGear(kit), "messing", heap()));
    loose.position.set(...GLOBE.center);
    const resting = kit.part("schale-rad", kit.mesh(kit.place(looseGear(kit, true), { rotate: [-24, 10, 12] }), "messing"));
    resting.position.set(...bowlRest);
    return kit.group(
      ...housing(kit), ...works(kit), loose, resting,
      kit.marker("anchor", "spender-auswurf", [-DISC.at, DISC.y - 0.05, AXIS_Z], [0, -1, 0]), kit.marker("anchor", "spender-rutsche", CHUTE[5], [0, -0.3, 1]), kit.marker("anchor", "spender-schale", [0, BOWL.y, 0.485], [0, 1, 0]),
      kit.marker("anchor", "spender-blick", [0, 1.3, 0.4]), kit.marker("light", "spender", [0, 1.64, 0.4]),
      kit.hotspot("hotspot-spender", kit.place(kit.bevelBox(0.93, 1.42, 0.6, { bevel: 0 }), { at: [0.045, 1.29, 0.3] })),
    );
  },
  clips: () => clips(),
});
