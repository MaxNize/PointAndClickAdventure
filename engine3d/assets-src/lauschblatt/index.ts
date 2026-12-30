// Vitas Heft mit losem Blatt und drei gerissenen Streifen für das Lausch-Rätsel (K2-R02, FA-E-62). Jeder Streifen ist ein eigener Teil und liegt
// flach auf y = 0, Ursprung in seiner Mitte. Wohin sie gehören, steht nur in content/boards/. Eingebunden in world3d/krankenfluegel/szenen.json.
import { defineAsset } from "../kit/index.ts";
import { heft } from "./heft.ts";
import { STRIPS } from "./measures.ts";
import { strip } from "./strips.ts";

export default defineAsset({
  id: "lauschblatt",
  budget: { triangles: 90000, size: [0.42, 0.016, 0.21], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.012, dirt: 0, ground: false, wall: false });
    return kit.group(heft(kit), ...Object.entries(STRIPS).map(([id, spec]) => strip(kit, id, spec)));
  },
});
