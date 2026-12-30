// Dieselbe Kiste, jetzt mit Deckel und unter Reginas Bett geschoben (Kapitel 2). Sie steht 9 cm hinter der Mitte des Klickkörpers, damit die
// Steppdecke davor hängt statt darin. Ursprung: Mitte des Klickkörpers auf dem Boden.
import { defineAsset } from "../kit/index.ts";
import { box, lid, SIZE } from "../zimmer-kiste/form.ts";

const BACK = -0.09;

export default defineAsset({
  id: "kiste-unterm-bett",
  budget: { triangles: 6000, size: [0.54, 0.22, 0.38], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0, ground: true, wall: false });
    const { wood, nails, rope } = box(kit), at = { at: [0, 0, BACK], rotate: [0, -4, 0] } as const, top = kit.place(lid(kit), { at: [0.004, SIZE[1], 0.002], rotate: [0, 1.2, 0] });
    return kit.group(
      kit.part("kiste-unterm-bett", kit.mesh(kit.place(kit.merge(wood, top), at), "holz"), kit.mesh(kit.place(nails, at), "nietenstahl"), kit.mesh(kit.place(rope, at), "papier")),
      kit.hotspot("hotspot-kiste-unterm-bett", kit.place(kit.bevelBox(0.6, 0.3, 0.46, { bevel: 0 }), { at: [0, 0.1, 0] })),
    );
  },
});
