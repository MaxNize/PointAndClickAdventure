// Platz 3 in der Menge der Betenden. Form und Regeln: `platz-mantel-1/coat.ts`.
import { defineAsset } from "../kit/index.ts";
import { worshipper } from "../platz-mantel-1/coat.ts";

export default defineAsset({
  id: "platz-mantel-3",
  budget: { triangles: 12000, size: [0.53, 1.56, 0.475], tolerance: 0.04 },
  build: (kit) => worshipper(kit, 3, ["steht"]),
});
