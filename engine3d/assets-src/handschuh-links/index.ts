// Linker Handschuh in Vitas Zimmer (Kapitel 2): Spiegelbild des rechten, dazu fehlen zwei Maschen auf dem Handrücken. Er lehnt am Kissen, der
// Handrücken zeigt in den Raum. Ursprung: Mitte des Bündchens, dort steht er auf der Decke.
import { glove, mirrored, type Stitch } from "../handschuh-rechts/form.ts";
import { defineAsset } from "../kit/index.ts";

/** Zwei gefallene Maschen schräg übereinander, mitten auf dem Handrücken */
export const MISSING: readonly Stitch[] = [[12, 6], [13, 7]];

export default defineAsset({
  id: "handschuh-links",
  budget: { triangles: 40000, size: [0.14, 0.17, 0.14], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.012, dirt: 0, ground: false, wall: false, growth: 0 });
    const { wool, rib, tail } = mirrored(kit, glove(kit, MISSING)), lean = (g: typeof wool) => kit.place(g, { at: [0, 0.008, 0], rotate: [-37, 9, 7] });
    return kit.group(kit.part("handschuh-links", kit.mesh(lean(wool), "samt"), kit.mesh(lean(rib), "papier"), kit.mesh(lean(tail), "samt")));
  },
});
