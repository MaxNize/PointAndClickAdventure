// „Der Perspektivist“: rahmt den Saal mit einem leeren Bilderrahmen aus Bronze ein.
import { defineAsset, type Kit } from "../kit/index.ts";
import { plinth } from "../kit/statue.ts";
import { figure } from "./figure.ts";
import { frame } from "./frame.ts";

export const BASE = 0.34;

export default defineAsset({
  id: "statue-perspektivist",
  budget: { triangles: 24000, size: [1.07, 2.55, 0.9] },
  build(kit: Kit) {
    kit.ambient({ detail: 0, distance: 0.28, dirt: 0.12 });
    return kit.group(
      ...plinth(kit, { size: [1, BASE, 0.9], label: ["DER PERSPEKTIVIST"] }),
      kit.mesh(kit.paint(kit.paintWear(figure(kit, BASE), { amount: 0.5, radius: 0.03, dirt: 0.1, scale: 0.2 }), { tone: 0.16 }), "stein"),
      ...frame(kit),
    );
  },
});
