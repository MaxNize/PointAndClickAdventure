// Siegeltafel über dem Großen Tor. Leer ein Versprechen: vier dunkle Mulden, genau in der Form dessen, was fehlt. Voll ein
// Sieg: vier Siegel, Ringe, Krone und der Rand zur Wand leuchten. Vorlage: foyer/room.svg, hotspot-siegeltafel.
import { defineAsset } from "../kit/index.ts";
import { seal } from "../siegel/seal.ts";
import { board, springRing } from "./board.ts";
import { clickClips } from "./clips.ts";
import { HALLS, HOLLOW, hollowX, SEAL_R } from "./plan.ts";

export default defineAsset({
  id: "siegeltafel",
  budget: { triangles: 16000, size: [2.1, 0.78, 0.16], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.12, wall: false });
    const { wood, brass, gold, copper, glow } = board(kit);
    // Knoten ohne Doppelpunkt: Nur sie kann ein Clip bewegen
    const named = (name: string, ...children: ReturnType<typeof kit.group>[]) => { const g = kit.group(...children); g.name = name; return g; };
    const slots = HALLS.flatMap((hall, i) => {
      const part = kit.part(`siegel-${hall}`, named(`lauf-${hall}`, seal(kit, { radius: SEAL_R, seed: hall, back: false, far: true })));
      part.position.set(hollowX(i), HOLLOW.y, HOLLOW.seat);
      const spring = kit.group(named(`feder-${hall}`, kit.group(kit.mesh(springRing(kit), "messing"))));
      spring.position.set(hollowX(i), HOLLOW.y, 0);
      return [part, spring];
    });
    return kit.group(
      ...wood.map((g) => kit.mesh(g, "holz-dunkel")), ...brass.map((g) => kit.mesh(g, "messing")), ...gold.map((g) => kit.mesh(g, "gold")), ...copper.map((g) => kit.mesh(g, "kupfer")),
      kit.part("tafel-glanz", ...glow.map((g) => kit.mesh(g, "leuchten-gold"))),
      ...slots,
      kit.hotspot("hotspot-siegeltafel", kit.place(kit.bevelBox(2.18, 0.86, 0.24, { bevel: 0 }), { at: [0, 3.61, 0.12] })),
      // Goldlicht auf Tafel und Wand, sobald alle vier Siegel sitzen
      kit.marker("light", "tafel", [0, 3.62, 0.85], [0, 0, -1]), kit.marker("anchor", "siegeltafel-blick", [0, 3.58, 0.09], [0, 0, 1]),
    );
  },
  clips: () => clickClips(),
});
