// Hebelpult mit Lampentafel. Zustände und Bewegungen stehen in world3d/maschinenraum/pult.json, Maße in layout.ts.
import { defineAsset } from "../kit/index.ts";
import { console_ } from "./console.ts";
import { lamps } from "./lamps.ts";
import { levers } from "./levers.ts";

export default defineAsset({
  id: "pult",
  budget: { triangles: 28000, size: [1.7, 2.44, 0.79] },
  build(kit) {
    kit.ambient({ growth: 0.02 });
    return kit.group(...console_(kit), ...levers(kit), ...lamps(kit));
  },
});
