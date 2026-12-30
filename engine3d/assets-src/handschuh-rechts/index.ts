// Gegenstand „Rechter Handschuh“ (Kapitel 3): von Regina von Hand gestrickt, schief wie der linke, nur andersherum. Form: form.ts.
import { defineAsset } from "../kit/index.ts";
import { glove } from "./form.ts";

export default defineAsset({
  id: "handschuh-rechts",
  budget: { triangles: 40000, size: [0.13, 0.2, 0.04], tolerance: 0.014 },
  build(kit) {
    kit.ambient({ distance: 0.012, dirt: 0, ground: false, wall: false, growth: 0 });
    const { wool, rib, tail } = glove(kit);
    return kit.group(kit.mesh(wool, "samt"), kit.mesh(rib, "papier"), kit.mesh(tail, "samt"));
  },
});
