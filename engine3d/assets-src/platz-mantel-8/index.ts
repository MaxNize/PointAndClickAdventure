// Platz 8 in der Menge der Betenden. Form und Regeln: `platz-mantel-1/coat.ts`.
import { defineAsset } from "../kit/index.ts";
import { worshipper } from "../platz-mantel-1/coat.ts";

export default defineAsset({
  id: "platz-mantel-8",
  budget: { triangles: 24000, size: [0.53, 1.56, 0.59], tolerance: 0.04 },
  build: (kit) => worshipper(kit, 8, ["steht", "kniet"]),
});
