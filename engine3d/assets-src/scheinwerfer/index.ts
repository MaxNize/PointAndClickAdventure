// Scheinwerfer an der Traverse, zielt in Ruhe auf Kolbens Platz auf der Bühne. Bügel dreht um Y, Kopf kippt um X. Rechts
// vorn hängt die Schaltschnur, an der Lio zieht. Ursprung auf Raumnull unter dem Scheinwerfer.
import { defineAsset } from "../kit/index.ts";
import { lamp, PAN, TILT } from "./kopf.ts";
import { CORD, HANDLE, pullSwitch, rigging, truss } from "./traverse.ts";

export default defineAsset({
  id: "scheinwerfer",
  budget: { triangles: 14000, size: [2.6, 5.1, 0.8], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.1, ground: false, wall: false });
    const middle = PAN[1] - TILT, reach = CORD[1] + 0.2 - HANDLE;
    return kit.group(
      ...truss(kit), ...rigging(kit), lamp(kit), ...pullSwitch(kit),
      kit.hotspot("hotspot-scheinwerfer", kit.merge(kit.place(kit.bevelBox(0.72, 0.68, 0.62, { bevel: 0 }), { at: [-0.06, middle, 0] }), kit.place(kit.bevelBox(0.17, reach, 0.17, { bevel: 0 }), { at: [CORD[0], HANDLE + reach / 2 - 0.04, CORD[2]] }))),
      kit.marker("anchor", "schaltschnur", [CORD[0], 1.36, CORD[2]]), kit.marker("anchor", "scheinwerfer", [0, middle, 0.05]),
    );
  },
});
