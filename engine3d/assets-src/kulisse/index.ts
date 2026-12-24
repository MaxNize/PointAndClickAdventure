// Kulisse der Bühne: Abendhimmel, drei Hügel, Burg, Baum, Wolke, Sterne und Mond, alles aus bemalter Pappe mit Latten auf
// der Rückseite, dazu der Schnürboden. Steht raumfest im Bühnenhaus (Boden 0,95 m).
import { defineAsset } from "../kit/index.ts";
import { moon, scenery, stars } from "./pappen.ts";
import { rigging } from "./schnuerboden.ts";

export default defineAsset({
  id: "kulisse",
  budget: { triangles: 28000, size: [4.66, 5.14, 1.5], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.14, growth: 0.1, ground: false, wall: false });
    return kit.group(...scenery(kit), ...rigging(kit), kit.part("kulisse-sterne", ...stars(kit)), kit.part("kulisse-mond", moon(kit)));
  },
});
