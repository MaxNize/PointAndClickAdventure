// Was auf den zwölf Regalen im Magazin liegt (skyline.ts). Vitas Stein wirft daraus eine Stadt an die Rückwand. Raumfest: Ursprung ist
// die Ecke des Raums.
import { defineAsset } from "../kit/index.ts";
import { shelve, stack } from "../kit/stores.ts";
import { cityOf, SHELVES } from "./skyline.ts";
import { shade, thing } from "./things.ts";

export default defineAsset({
  id: "magazin-stadt",
  budget: { triangles: 50000, size: [11.9, 0.56, 2.8], tolerance: 0.4 },
  build(kit) {
    kit.ambient({ distance: 0.14, detail: 0, ground: false, wall: false });
    const heaps = SHELVES.flatMap((shelf) => {
      const random = kit.rng(shelf.id), pieces = cityOf(shelf), seen = shelve(kit, stack(...pieces.filter((p) => p.only !== "shadow").map((p) => thing(kit, p, random))));
      for (const mesh of seen) mesh.userData.castShadow = false;
      return [...seen, kit.mesh(kit.merge(pieces.filter((p) => p.only !== "seen").map((p) => shade(kit, p))), "holz-dunkel")];
    });
    return kit.group(...heaps);
  },
});
