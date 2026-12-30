// Hausplan am Pfeiler neben der Zimmertür (Kapitel 3): drei Stockwerke mit Tinte auf einem gefalteten Blatt, drei Stationen angekreuzt.
// Was gezeichnet und beschriftet ist, steht in plan.ts. Ursprung: unten in der Mitte, die Wand berührt es bei z = 0.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen, ribbons } from "../kit/paper.ts";
import type { V3 } from "../kit/solid.ts";
import { cross, DETAILS, freehand, STATIONS, WALLS } from "./plan.ts";

export const SHEET = { wide: 0.26, high: 0.37 } as const;
const NAILS: readonly V3[] = [[-0.117, 0.357, 0.0035], [0.118, 0.354, 0.0035], [-0.115, 0.013, 0.0035]];
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

export default defineAsset({
  id: "korridor-karte",
  budget: { triangles: 26000, size: [0.27, 0.375, 0.022], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.03, dirt: 0, ground: false, wall: true });
    // Unten rechts fehlt der Nagel: Die Ecke rollt sich ab. Zweimal gefaltet, so passte das Blatt in eine Tasche.
    const sheet = paper(kit, { wide: SHEET.wide, high: SHEET.high, seed: "hausplan", tone: 0.55, worn: 0.75, step: 0.007, torn: { right: 0.004, bottom: 0.003 }, folds: { x: [[0.004, 0.003]], y: [[0.128, -0.0025], [0.24, 0.003]] }, stains: [[-0.06, 0.2, 0.034]], curl: (x, y) => 0.0035 + 2.6 * Math.max(0, x + (0.09 - y) * 0.7 - 0.075) ** 2 });
    const walls = ribbons(freehand(kit, WALLS, 0.0022, 3), 0.0013), details = ribbons(freehand(kit, DETAILS, 0.0014, 90), 0.0005);
    const names = STATIONS.map(({ name, at }, i) => pen(kit, [name], at, { size: 0.0088, seed: `station-${i}`, wide: 0.0009, hand: 0.06, narrow: 0.86 })), marks = ribbons(STATIONS.flatMap(({ cross: at }) => cross(at)), 0.0019);
    const nails = NAILS.map((at, i) => kit.place(kit.lathe([[0, 0], [0.0022, 0], [0.0022, 0.006], [0.0056, 0.0065], [0.005, 0.0085], [0, 0.0095]], { segments: 12, bevel: 0, crease: 50 }), { at, rotate: [90 + i * 3, 0, 4 - i * 4] }));
    return kit.group(
      kit.part("korridor-karte", finer(kit, "hausplan", 1.8, kit.mesh(own(sheet.page), "papier")), kit.pivot("hausplan-tinte", [0, 0, 0], kit.mesh(own(sheet.lay([walls, details, ...names, marks])), "tafel", { castShadow: false })), kit.mesh(kit.merge(...nails), "gusseisen")),
      kit.hotspot("hotspot-karte", kit.place(kit.bevelBox(0.34, 0.44, 0.06, { bevel: 0 }), { at: [0, 0.185, 0.03] })),
    );
  },
});
