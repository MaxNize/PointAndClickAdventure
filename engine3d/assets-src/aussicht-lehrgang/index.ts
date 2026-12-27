// Blick aus dem Fenster des Lehrgangs auf den Hof der Akademie, je Fassung ein Teil, gezeichnet wird immer nur eines. `covers` in effekte.json nennt sie der Reihe nach.
// Ursprung: Ecke des Raums wie bei der Hülle. Das Incendium sieht man von hier nicht, es liegt auf der anderen Seite.
import { defineAsset } from "../kit/index.ts";
import { Panorama } from "./project.ts";
import { type Hour, sky } from "./sky.ts";
import { yard } from "./yard.ts";

export const HOURS: readonly Hour[] = ["herbst", "regen", "abend", "schnee", "schneeabend", "fruehling", "sommernacht"];
export default defineAsset({
  id: "aussicht-lehrgang",
  budget: { triangles: 90000, size: [23, 75, 13], tolerance: 8 },
  build(kit) {
    kit.ambient(false);
    return kit.group(...HOURS.map((hour) => {
      const p = new Panorama();
      sky(kit, p, hour); yard(kit, p, hour);
      return kit.part(`aussicht-${hour}`, kit.mesh(p.done(), "bild", { castShadow: false }));
    }));
  },
});
