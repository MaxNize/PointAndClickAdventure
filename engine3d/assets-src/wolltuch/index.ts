// Gegenstand „Wolltuch“ (K1-R08): das gefaltete Tuch aus `form.ts`, aufgestellt mit Loch und Fransen nach vorn. Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { SIZE, wolltuch } from "./form.ts";

export default defineAsset({
  id: "wolltuch",
  budget: { triangles: 30000, size: [SIZE[0], SIZE[2], SIZE[1]], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0, ground: false, wall: false });
    const cloth = wolltuch(kit);
    cloth.rotation.x = Math.PI / 2;
    cloth.position.set(0, SIZE[2] / 2, -SIZE[1] / 2);
    return kit.group(cloth);
  },
});
