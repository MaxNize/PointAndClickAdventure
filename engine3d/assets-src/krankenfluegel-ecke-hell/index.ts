// Helle Ecke am Schreibtisch: Klickkörper, dazu eine Hakenleiste mit Handtuch an der rechten Wand (x = +0,35). Ohne eigenes Teil, denn
// die Leiste hängt immer da; wann man die Ecke anklicken kann, sagt room.json. Ursprung: Mitte der Standfläche.
import { cloth } from "../bett-links/bedding.ts";
import { walnut } from "../kit/joinery.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";

const WALL = 0.35, Y = 1.62;

export default defineAsset({
  id: "krankenfluegel-ecke-hell",
  budget: { triangles: 4000, size: [0.14, 0.62, 0.72], tolerance: 0.15 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.04, wall: false, ground: false });
    const rail = walnut(kit, kit.place(kit.board(0.022, 0.085, 0.7, { bevel: 0.005, rim: 0 }), { at: [WALL - 0.012, Y, 0] }), 0.4, { seed: "hakenleiste" });
    const hooks = [-0.24, 0, 0.24].map((z) => kit.tube([[WALL - 0.02, Y - 0.01, z], [WALL - 0.075, Y - 0.018, z], [WALL - 0.085, Y + 0.02, z]], 0.005, { bend: 0.016, bendSegments: 3, radial: 7 }));
    // Über den Haken geworfen: oben schmal, darunter fallen die Falten auseinander
    const towel = cloth(30, 14, (u, v): V3 => {
      const a = u * 2 - 1, wide = 0.045 + 0.11 * Math.min(1, v * 2.2) ** 0.6, wave = Math.sin(a * 9 + 1) * 0.016 * (0.35 + v) + Math.sin(a * 21) * 0.005;
      return [WALL - 0.07 + 0.02 * a * a - wave * 0.8 - 0.012 * v, Y + 0.004 - v * 0.55 - Math.abs(a) * 0.05 * (1 - v) + 0.02 * a * v, 0.24 + a * wide];
    }, 0.003);
    return kit.group(...laid(kit, { holz: [rail], "eisen-matt": hooks, stein: [linen(kit, towel, 0.05)] }), kit.hotspot("hotspot-ecke-hell", kit.place(kit.bevelBox(0.4, 1.8, 0.7, { bevel: 0 }), { at: [0, 0.9, 0] })));
  },
});
