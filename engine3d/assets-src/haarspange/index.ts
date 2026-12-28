// Gegenstand „Haarspange“ (K1-R08): die Form aus `form.ts`, aufgestellt mit der Schauseite nach +Z. Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { haarspange, SIZE } from "./form.ts";

export default defineAsset({
  id: "haarspange",
  budget: { triangles: 14000, size: [SIZE[0], SIZE[2], SIZE[1]], tolerance: 0.012 },
  build(kit) {
    kit.ambient({ distance: 0.015, growth: 0, ground: false, wall: false });
    const clip = haarspange(kit);
    clip.rotation.x = Math.PI / 2;
    clip.position.set(0, SIZE[2] / 2 - 0.004, -0.016);
    return kit.group(clip);
  },
});
