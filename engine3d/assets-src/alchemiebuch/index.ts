// Gegenstand „Erstes Alchemiebuch“ (K1-R08): die Form aus `form.ts`, sie steht schon richtig. Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { alchemiebuch, SIZE } from "./form.ts";

export default defineAsset({
  id: "alchemiebuch",
  budget: { triangles: 30000, size: [SIZE[0], 0.294, 0.07], tolerance: 0.012 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0, ground: false, wall: false });
    return kit.group(alchemiebuch(kit, true));
  },
});
