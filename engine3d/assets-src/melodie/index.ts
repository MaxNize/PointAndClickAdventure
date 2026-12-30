// Das Summen als Linie in der Luft über Vitas Bett (K2-R04): vier Gruppen aus drei Strichen, tief, hoch und höher, wie der Bruder seine Lieder
// aufschrieb. So geht das Rätsel auch ohne Ton. Dieselben Zeichen stehen auf den Streifen. Orte und Höhen wie die Graukästen in beigabe.json.
import { ribbons } from "../kit/paper.ts";
import { defineAsset } from "../kit/index.ts";
import { neume, type Tone } from "../notizbuch-seiten/measures.ts";

export const GROUPS: readonly (readonly Tone[])[] = [["hoch", "tief", "höher"], ["tief", "tief", "hoch"], ["höher", "hoch", "tief"], ["tief", "hoch", "tief"]];
/** Abstand der Gruppen und der Töne darin, Höhe des tiefsten und Spanne bis zum höchsten */
const GROUP = 0.37, STEP = 0.1, LOW = 0.13, SPAN = 0.39;

export default defineAsset({
  id: "melodie",
  budget: { triangles: 4000, size: [1.42, 0.42, 0.01], tolerance: 0.04 },
  build(kit) {
    return kit.group(...GROUPS.map((tune, i) => {
      const { strokes, links } = neume(tune, { step: STEP, high: SPAN, long: 0.082, rise: 0.1 }), line = kit.mesh(kit.place(kit.merge(ribbons(strokes, 0.0088), ribbons(links, 0.0022)), { at: [i * GROUP, LOW, 0] }), "leuchten-mond", { castShadow: false });
      line.userData.glow = 0.8;
      return kit.part(`ton-${i + 1}`, line);
    }));
  },
});
