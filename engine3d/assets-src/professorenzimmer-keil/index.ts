// Der Holzkeil am Boden des Professorenzimmers, bis er im Beutel liegt. Bau wie der Gegenstand (`holzkeil/bau.ts`), etwas größer, damit man ihn vom
// Eingang aus sieht.
import { defineAsset } from "../kit/index.ts";
import { keil } from "../holzkeil/bau.ts";

const BIG = 1.35;

export default defineAsset({
  id: "professorenzimmer-keil",
  budget: { triangles: 26000, size: [0.15, 0.049, 0.1], tolerance: 0.012 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0.2, ground: true, wall: false });
    const piece = kit.group(...keil(kit));
    piece.scale.setScalar(BIG); piece.rotation.y = 0.35;
    return kit.group(
      kit.part("keil-am-boden", piece),
      kit.hotspot("hotspot-keil", kit.place(kit.bevelBox(0.35, 0.18, 0.18, { bevel: 0 }), { at: [0, 0.08, 0] })),
    );
  },
});
