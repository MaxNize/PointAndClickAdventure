// Wo das Licht des Fensters auf den Boden fällt. Es selbst kommt aus `lights.json`, die gemalten Flecken in `base.json` gelten nur noch
// für den Graukasten. Hier liegt, was der Wind unter die Bank geweht hat, dazu der Ort für den Staub in der Bahn.
// Ursprung: Fenstermitte am Boden, der Raum liegt bei −X.
import { defineAsset } from "../kit/index.ts";
import { Foliage } from "../kit/tree.ts";

export default defineAsset({
  id: "fensterlicht",
  budget: { triangles: 300, size: [1.4, 0.05, 1.7], tolerance: 0.2 },
  build(kit) {
    kit.ambient(false);
    const random = kit.rng("laub-unter-dem-fenster"), out = new Foliage(), at = () => random() ** 1.7;
    for (let i = 0; i < 26; i++) out.leaf([-0.12 - at() * 1.6, 0.012, (random() - 0.5) * 1.8], 0.045 + random() * 0.03, random, [255, 20, 110], 200);
    const g = kit.deform(out.done(), (p) => { p.y = 0.008 + Math.max(0, p.y) * 0.22; });
    g.userData.painted = true;
    return kit.group(kit.mesh(g, "holz", { castShadow: false }), kit.marker("emit", "lichtbahn", [-2.6, 1.3, 0]));
  },
});
