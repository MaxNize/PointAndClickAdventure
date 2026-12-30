// Kleine Dinge auf dem Pflaster am Abendplatz: `part:rest-1` zwei Handschuhe, `part:rest-2` ein Brief, beide auf demselben Fleck, also nie zugleich
// zu sehen. `part:rest-3` ein Halm links daneben. Gebaut für tiefes Gegenlicht und einen flachen Blick aus 2,4 m: Umriss und Schatten zählen.
// Ursprung: Mitte auf dem Boden, +Z zur Kamera.
import { defineAsset } from "../kit/index.ts";
import { gloves } from "./gloves.ts";
import { letter } from "./letter.ts";
import { stalk } from "./stalk.ts";

/** Fuß des Halms */
export const STALK = [-0.2, 0, 0.08] as const;

export default defineAsset({
  id: "platz-abend-rest",
  budget: { triangles: 8000, size: [0.45, 0.18, 0.28], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0, detail: 0, dirt: 0, wall: false });
    const { under, over } = gloves(kit), { pages, ink } = letter(kit);
    return kit.group(
      kit.part("rest-1", kit.mesh(kit.merge(under.wool, over.wool), "samt"), kit.mesh(kit.merge(under.rib, over.rib), "papier")),
      kit.part("rest-2", kit.mesh(pages, "papier"), kit.mesh(ink, "tafel", { castShadow: false })),
      kit.part("rest-3", kit.mesh(kit.place(stalk(kit), { at: [...STALK] }), "bild")),
    );
  },
});
