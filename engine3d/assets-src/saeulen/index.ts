// Säulen und Wandpfeiler der Rotunde. Raumfest, Maße und Lagen aus der Hülle.
import { defineAsset } from "../kit/index.ts";
import { COLUMNS, FRONT, MIDDLE, PILASTERS, RADIUS } from "../foyer-huelle/plan.ts";
import { own, turned } from "../foyer-huelle/surface.ts";
import { column } from "./column.ts";
import { lesene, pilaster } from "./pilaster.ts";

export default defineAsset({
  id: "saeulen",
  budget: { triangles: 12000, size: [12.12, 5.33, 10.07], tolerance: 0.2 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0, ground: true, wall: false });
    // Schauseite zur Hallenmitte, damit die Schnecken zur Kamera sehen und die Deckplatte unter dem Gebälkarm sitzt
    const free = COLUMNS.flatMap(([x, z]) => { const turn = (Math.atan2(MIDDLE[0] - x, MIDDLE[1] - z) * 180) / Math.PI; return column(kit).map((g) => kit.place(g, { at: [x, 0, z], rotate: [0, turn, 0] })); });
    const walls = PILASTERS.flatMap((deg) => (Math.abs(deg) > FRONT ? lesene(kit) : pilaster(kit)).map((g) => turned(kit, kit.place(g, { at: [0, 0, -RADIUS] }), deg)));
    return kit.group(kit.mesh(own(kit.merge(free)), "stein"), kit.mesh(own(kit.merge(walls)), "stein"));
  },
});
