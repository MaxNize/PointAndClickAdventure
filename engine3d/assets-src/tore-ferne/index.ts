// Ferne vor den Toren, gemalt für das Auge der Standardkamera: Himmel, Tal, der Stein in seinem Ring und die Terrasse vor der Schwelle.
import { defineAsset } from "../kit/index.ts";
import { dusk } from "./dusk.ts";
import { distance, terrace } from "./far.ts";
import { type Season, SUMMER, WINTER } from "./tones.ts";

export default defineAsset({
  id: "tore-ferne",
  budget: { triangles: 160000, size: [125, 56, 30.5], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const painted = (g: ReturnType<typeof dusk>) => kit.mesh(g, "bild", { castShadow: false });
    const scene = (season: Season) => [painted(distance(kit, season)), painted(terrace(kit, season))];
    // Die Fassung des Prologs verlangt der Vertrag. Ihn spielt niemand hier, deshalb ist sie leer.
    return kit.group(kit.part("ferne", kit.palette("albedo", ...scene(WINTER)), kit.palette("citrinitas", ...scene(SUMMER)), kit.palette("nigredo")), kit.part("daemmerung", painted(dusk(kit))));
  },
});
