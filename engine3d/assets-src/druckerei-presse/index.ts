// Eiserne Handpresse: vier Säulen, Tiegel mit Kniegelenk, herausgefahrener Karren mit Satz, zwei Farbballen. Sie steht still, nichts bewegt sich.
// Ursprung: Mitte am Boden, +Z zur Kamera. Maße in layout.ts.
import { defineAsset } from "../kit/index.ts";
import { shelve, stack } from "../kit/stores.ts";
import { balls } from "./ballen.ts";
import { frame } from "./frame.ts";
import { carriage } from "./karren.ts";
import { press } from "./tiegel.ts";

export default defineAsset({
  id: "druckerei-presse",
  budget: { triangles: 40000, size: [1.4, 2.05, 0.95] },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.08, ground: true, wall: false });
    return kit.group(
      ...shelve(kit, stack(frame(kit), press(kit), ...carriage(kit), balls(kit))),
      kit.hotspot("hotspot-presse", kit.place(kit.bevelBox(1.4, 1.7, 0.9, { bevel: 0 }), { at: [0, 0.85, 0] })),
    );
  },
});
