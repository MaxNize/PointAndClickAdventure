// Der Rest des Rings am Morgen: dasselbe Netz wie `platz-abend-ring`, beleuchtet wie `platz-abend-krater-m` und aus demselben Grund ein eigenes
// Modell. Steht in `covers` vor `part:ring-a`.
import { createKit, defineAsset } from "../kit/index.ts";
import { DAWN } from "../platz-abend-krater/dawn.ts";
import evening, { ruin, STUFFS } from "../platz-abend-ring/index.ts";

export default defineAsset({
  id: "platz-abend-ring-m",
  budget: { triangles: 80000, size: [62, 11.5, 11], tolerance: 4 },
  build(kit) {
    kit.ambient(false);
    return kit.group(kit.part("ring-m", kit.mesh(ruin(createKit(evening.id).kit, STUFFS.slice(0, 1), DAWN)[0]!, "bild-fels", { castShadow: false })));
  },
});
