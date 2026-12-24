// „Göttin der Geometrie“: hebt einen Bronzezirkel und trägt einen Mantel, hinter dem sogar Hubert verschwindet.
import { defineAsset, type Kit } from "../kit/index.ts";
import { figure } from "./figure.ts";
import { compass } from "./compass.ts";
import { plinth } from "../kit/statue.ts";

export const BASE = 0.37;

export default defineAsset({
  id: "statue-goettin",
  budget: { triangles: 28000, size: [1.23, 2.72, 0.95] },
  build(kit: Kit) {
    kit.ambient({ detail: 0, distance: 0.28, dirt: 0.12 });
    return kit.group(
      ...plinth(kit, { size: [1.2, BASE, 0.95], label: ["GÖTTIN DER GEOMETRIE"] }),
      kit.mesh(kit.paint(kit.paintWear(figure(kit, BASE), { amount: 0.5, radius: 0.03, dirt: 0.1, scale: 0.2 }), { tone: 0.16 }), "stein"),
      ...compass(kit),
    );
  },
});
