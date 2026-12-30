// „Freie Stelle“ am Platz: Wo sonst Kinder tanzen, ist der Stein von vielen Füßen blank. Sie liegt ganz auf einer Platte, die Fugen bleiben frei.
import { defineAsset } from "../kit/index.ts";
import { wornStone } from "./stone.ts";

export default defineAsset({
  id: "platz-leere-stelle",
  budget: { triangles: 1200, size: [1.04, 0.05, 0.64], tolerance: 0.08 },
  build(kit) {
    kit.ambient(false);
    const stone = wornStone(kit, "freie-stelle", { at: [-0.08, -0.17], size: [0.52, 0.32], ground: { y: -0.0047, tone: -0.76, dirt: 0.07 } });
    return kit.group(kit.part("freie-stelle", kit.mesh(stone, "putz", { castShadow: false })), kit.hotspot("hotspot-leere-stelle", kit.place(kit.bevelBox(1.04, 0.07, 0.64, { bevel: 0 }), { at: [0, 0.035, 0] })));
  },
});
