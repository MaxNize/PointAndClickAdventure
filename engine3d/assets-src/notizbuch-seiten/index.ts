// Aufgeschlagenes Notizbuch mit sechs Streifen für das Melodie-Rätsel (K2-R04, FA-E-62). Jeder Streifen ist ein eigener Teil und liegt flach
// auf y = 0, Ursprung in seiner Mitte. Wohin sie gehören, steht nur in content/boards/. Eingebunden ist es in world3d/zimmer/szenen.json.
import { defineAsset } from "../kit/index.ts";
import { book } from "./book.ts";
import { STRIPS } from "./measures.ts";
import { strip } from "./strips.ts";

export default defineAsset({
  id: "notizbuch-seiten",
  budget: { triangles: 150000, size: [0.4, 0.028, 0.256], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.012, dirt: 0, ground: false, wall: false });
    return kit.group(book(kit), ...Object.entries(STRIPS).map(([id, spec]) => strip(kit, id, spec)));
  },
});
