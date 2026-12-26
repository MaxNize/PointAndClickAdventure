// Der nasse Brief ohne Namen: Umschlag mit gewellter Kante, rotes Siegel, darin ein Kräuterzweig. Platzhalter, liegt flach, Ursprung unten in der Mitte.
import { defineAsset } from "../kit/index.ts";

export default defineAsset({
  id: "brief-kranke-mutter",
  budget: { triangles: 800, size: [0.19, 0.018, 0.12], tolerance: 0.25 },
  build(kit) {
    const paper = kit.place(kit.bevelBox(0.19, 0.008, 0.12, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0.004, 0] });
    const seal = kit.place(kit.lathe([[0, 0], [0.018, 0], [0.017, 0.005], [0.012, 0.006], [0, 0.006]], { segments: 14, bevel: 0 }), { at: [0, 0.008, 0.01] });
    const twig = kit.tube([[-0.013, 0.0145, 0.02], [0, 0.016, 0.01], [0.014, 0.0145, -0.004]], 0.0016, { radial: 4 });
    return kit.group(kit.mesh(paper, "papier"), kit.mesh(seal, "samt"), kit.mesh(twig, "gusseisen"));
  },
});
