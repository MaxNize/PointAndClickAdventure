// Spur auf dem Vorführtisch: drei kleine Flaschen dicht beieinander, zwischen ihnen tickt es. Später lehnt eine Taschenuhr in der Lücke.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { vessel } from "../laborregal-links/glass.ts";
import { display } from "../laborregal-links/stock.ts";
import { chain, watch } from "./watch.ts";

/** Tischplatte, 1 cm unter dem Ursprung */
const TOP = -0.0105;
const bottles = (kit: Kit): Object3D[] => display(kit, stack(
  put(kit, vessel(kit, { shape: "flasche", h: 0.145, fill: 0.5, inside: "leder", tag: true, dust: 0.5 }), { at: [-0.058, TOP, -0.022], rotate: [0, 8, 0] }),
  put(kit, vessel(kit, { shape: "rund", h: 0.118, fill: 0.36, inside: "wachs", tag: false, dust: 0.4 }), { at: [0.056, TOP, -0.014], rotate: [0, -12, 0] }),
  put(kit, vessel(kit, { shape: "flasche", h: 0.112, fill: 0.55, inside: "leder", tag: true, dust: 0.6 }), { at: [0.002, TOP, -0.046], rotate: [0, -5, 0] }),
));

export default defineAsset({
  id: "r01-spur-flaschen",
  budget: { triangles: 30000, size: [0.19, 0.15, 0.17], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ distance: 0.03, ground: true, wall: false, detail: 0.05 });
    const clock = kit.group(...watch(kit));
    clock.position.set(-0.004, TOP + 0.0315, 0.016); clock.rotation.set(-0.42, 0.1, 0.16);
    return kit.group(
      kit.part("ticken-flaschen", ...bottles(kit)), kit.part("taschenuhr", ...bottles(kit), clock, chain(kit, [[-0.012, TOP + 0.066, 0.001], [-0.03, TOP + 0.03, 0.02], [-0.045, TOP + 0.002, 0.045], [-0.01, TOP + 0.002, 0.066], [0.036, TOP + 0.002, 0.058], [0.058, TOP + 0.002, 0.036]])),
      kit.hotspot("hotspot-spur-flaschen", kit.place(kit.bevelBox(0.2, 0.18, 0.14, { bevel: 0 }), { at: [0, 0.07, 0] })),
    );
  },
});
