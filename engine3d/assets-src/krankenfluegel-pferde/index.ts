// Zwei gleiche Holzpferde, das eine abgegriffen, das andere wie neu. Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { put, shelve, stack } from "../kit/stores.ts";
import { horse } from "./horse.ts";

export default defineAsset({
  id: "krankenfluegel-pferde",
  budget: { triangles: 11000, size: [0.17, 0.13, 0.14], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.05, ground: true, wall: false });
    const pair = stack(put(kit, horse(kit, true), { at: [-0.012, 0.0045, 0.04], rotate: [0, 14, 0] }), put(kit, horse(kit, false), { at: [0.012, 0.0045, -0.032], rotate: [0, 3, 0] }));
    return kit.group(kit.part("r08-pferde", ...shelve(kit, pair), kit.hotspot("hotspot-pferde", kit.place(kit.bevelBox(0.2, 0.2, 0.2, { bevel: 0 }), { at: [0, 0.1, 0] }))));
  },
});
