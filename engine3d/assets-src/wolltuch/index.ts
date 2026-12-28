// Gegenstand „Wolltuch“ (K1-R08): das gefaltete Tuch aus `form.ts`, aufgehängt mit Loch und Fransen nach vorn. Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { SIZE, wolltuch } from "./form.ts";

export default defineAsset({
  id: "wolltuch",
  budget: { triangles: 30000, size: [SIZE[0], 0.322, 0.106], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0, ground: false, wall: false });
    const cloth = wolltuch(kit, 44, true);
    cloth.rotation.x = Math.PI / 2;
    // Fransen und Bauch reichen 2 cm unter die Faltkante
    cloth.position.set(0, SIZE[2] / 2 + 0.0196, -SIZE[1] / 2 + 0.005);
    return kit.group(cloth);
  },
});
