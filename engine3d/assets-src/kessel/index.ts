// Dampfkessel des Maschinenraums. Maße in layout.ts, Bewegungen und Glut in world3d/maschinenraum/dampfmaschine.json, Dampf und
// Flammen in emitters.json. Die Rauchrohre reichen bis unter die Decke, deshalb ist das Asset 4,6 m hoch.
import { defineAsset } from "../kit/index.ts";
import { armature } from "./armature.ts";
import { furnace } from "./furnace.ts";
import { shell } from "./shell.ts";

export default defineAsset({
  id: "kessel",
  budget: { triangles: 45000, size: [2.25, 4.6, 2.2] },
  build(kit) {
    kit.ambient({ growth: 0.005, distance: 0.45 });
    return kit.group(
      ...shell(kit), ...furnace(kit), ...armature(kit),
      kit.marker("anchor", "kessel-blick", [0, 0.75, 0.7], [0, 0, 1]),
      // Umriss des Klickziels wie im SVG: Trommel mit Kuppel, ohne die Rauchrohre
      kit.hotspot("hotspot-kessel", kit.lathe([[0, 0], [0.93, 0], [0.93, 1.8], [0.72, 2.3], [0.36, 2.72], [0, 2.72]], { segments: 14, bevel: 0 })),
    );
  },
});
