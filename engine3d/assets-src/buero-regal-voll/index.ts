// Die Akten, die im Regal von Ordo Cera die Lücke füllen. Steht dort, wo `buero-regal` steht, und zeigt sich über `part:buero-regal-voll`.
// Sie sind neuer als die anderen: Pappe noch glatt, Schilder hell. Ursprung wie beim Regal.
import { files, GAP, LEVELS, ROW } from "../buero-regal/files.ts";
import { defineAsset } from "../kit/index.ts";
import { shelve } from "../kit/stores.ts";

export default defineAsset({
  id: "buero-regal-voll",
  budget: { triangles: 3000, size: [GAP.to - GAP.from, 0.305, 0.25], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.02, ground: false, wall: false });
    return kit.part("buero-regal-voll", ...shelve(kit, files(kit, "luecke", GAP.from + 0.001, GAP.to - 0.001, LEVELS[ROW], true)));
  },
});
