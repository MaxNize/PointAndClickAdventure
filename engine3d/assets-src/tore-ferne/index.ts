// Ferne vor den Toren, gemalt für das Auge der Standardkamera: Himmel, Tal, der Stein in seinem Ring und die Terrasse vor der Schwelle.
import { defineAsset } from "../kit/index.ts";
import { distance, terrace } from "./far.ts";

export default defineAsset({
  id: "tore-ferne",
  budget: { triangles: 60000, size: [125, 56, 30.5], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    return kit.group(...[distance(kit), terrace(kit)].map((g) => kit.mesh(g, "bild", { castShadow: false })));
  },
});
