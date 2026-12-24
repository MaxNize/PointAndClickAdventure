// Wandzahnrad: dreht sich, treibt über den Riemen den Spender an und ist sehr stolz darauf. Maße in layout.ts, Riemen in
// belt.ts, Bewegungen in world3d/werkstatt/riemen.json (gerechnet von motions.ts).
import { defineAsset } from "../kit/index.ts";
import { gear } from "./gear.ts";
import { AXIS, GEAR } from "./layout.ts";
import { mount, shaft } from "./mount.ts";

export default defineAsset({
  id: "wandzahnrad",
  budget: { triangles: 14000, size: [1.61, 1.67, 0.28] },
  build(kit) {
    kit.ambient({ growth: 0 });
    const wheel = gear(kit), rear = kit.group(...shaft(kit));
    rear.position.z = -GEAR.z; // Welle und Riemenscheibe sind in Wandmaßen gebaut und drehen mit
    wheel.add(rear);
    return kit.group(wheel, ...mount(kit), kit.marker("anchor", "wandrad", [AXIS[0], AXIS[1], 0.26], [0, 0, 1]));
  },
});
