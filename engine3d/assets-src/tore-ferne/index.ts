// Ferne vor den Toren, gemalt für das Auge der Standardkamera: Himmel, Tal, der Stein in seinem Ring und die Terrasse vor der Schwelle.
import { defineAsset } from "../kit/index.ts";
import { dusk } from "./dusk.ts";
import { distance, terrace } from "./far.ts";

export default defineAsset({
  id: "tore-ferne",
  budget: { triangles: 84000, size: [125, 56, 30.5], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const painted = (g: ReturnType<typeof dusk>) => kit.mesh(g, "bild", { castShadow: false });
    return kit.group(painted(distance(kit)), painted(terrace(kit)), kit.part("daemmerung", painted(dusk(kit))));
  },
});
