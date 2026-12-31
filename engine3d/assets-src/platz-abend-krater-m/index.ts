// Der Krater am Morgen: dasselbe Netz wie `platz-abend-krater`, nur anders beleuchtet (`dawn.ts` dort). Ein eigenes Modell, damit die GLB der beiden
// Abendfassungen bleibt, wie sie ist: An ihr hängt das gebackene Licht des Raums. Steht in `covers` vor `part:krater-a`.
import { createKit, defineAsset } from "../kit/index.ts";
import evening, { crater, STUFFS } from "../platz-abend-krater/index.ts";
import { DAWN } from "../platz-abend-krater/dawn.ts";

export default defineAsset({
  id: "platz-abend-krater-m",
  budget: { triangles: 90000, size: [86, 6.4, 41], tolerance: 4 },
  build(kit) {
    kit.ambient(false);
    // Zufall aus dem Kit des Abends, sonst lägen die Platten woanders.
    return kit.group(kit.part("krater-m", kit.mesh(crater(createKit(evening.id).kit, STUFFS.slice(0, 1), DAWN)[0]!, "bild-fels", { castShadow: false })));
  },
});
