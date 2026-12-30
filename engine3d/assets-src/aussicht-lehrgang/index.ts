// Blick aus dem Fenster des Lehrgangs auf den Hof der Akademie, je Fassung ein Teil, gezeichnet wird immer nur eines. `covers` in effekte.json nennt sie der Reihe nach.
// Ursprung: Ecke des Raums wie bei der Hülle. Das Incendium sieht man von hier nicht, es liegt auf der anderen Seite.
import { defineAsset } from "../kit/index.ts";
import { Panorama } from "./project.ts";
import { type Hour, sky } from "./sky.ts";
import { yard } from "./yard.ts";

type Seasonal = Exclude<Hour, "schwefel" | "schwefelbluete">;
export const HOURS: readonly Seasonal[] = ["herbst", "regen", "abend", "schnee", "schneeabend", "fruehling", "sommernacht"];
/** Diese Zeiten zeigt auch Kapitel 2, dort unter gelbem Himmel */
const YELLOW: Partial<Record<Seasonal, Hour>> = { herbst: "schwefel", fruehling: "schwefelbluete" };
export default defineAsset({
  id: "aussicht-lehrgang",
  budget: { triangles: 115000, size: [23, 75, 13], tolerance: 8 },
  build(kit) {
    kit.ambient(false);
    const scene = (hour: Hour) => { const p = new Panorama(); sky(kit, p, hour); yard(kit, p, hour); return kit.mesh(p.done(), "bild", { castShadow: false }); };
    return kit.group(...HOURS.map((hour) => {
      const later = YELLOW[hour];
      // Die Fassung des Prologs verlangt der Vertrag. Ihn spielt niemand hier, deshalb ist sie leer. Silber steht vorn und gilt auch ohne Farbwelt.
      return kit.part(`aussicht-${hour}`, ...(later ? [kit.palette("albedo", scene(hour)), kit.palette("citrinitas", scene(later)), kit.palette("nigredo")] : [scene(hour)]));
    }));
  },
});
