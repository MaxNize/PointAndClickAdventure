// Tür zwischen Lehrgang (vorn, +Z) und Professorenzimmer: schwer, von oben bis unten geflickt, keine Leiste aus demselben Holz.
// Ursprung: Mitte der Schwelle in der Wand des Gangs. Links ist zwischen Türloch und Vitrine nur für 9 cm Bekleidung Platz.
import type { MaterialName } from "../../src/materials/names.ts";
import { DOORWAY, doorTargets, heads, leafPivot, own, pintle } from "../kit/doorway.ts";
import { behind, doorstep, framed, meshes, type Opening } from "../kit/doorframe.ts";
import { defineAsset } from "../kit/index.ts";
import { type Goods, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { boards, fittings, ledges, nameplate, repairs } from "./leaf.ts";

const HOLE: Opening = { half: DOORWAY.half, high: DOORWAY.top, deep: 0.42 };
/** Bekleidung: wie weit sie neben das Loch und in den Raum steht */
export const CASING = { left: 0.085, right: 0.105, proud: 0.088 } as const;

/** Links dreimal gestückelt, rechts ein ganzes Stück, der Sturz mit einer Eisenklammer über dem Riss */
function casing(kit: Kit): Goods {
  const { half, high } = HOLE, goods: Goods = { holz: [], "holz-dunkel": [], dielen: [], gusseisen: [] }, d = CASING.proud;
  const post = (name: MaterialName, x: number, w: number, y0: number, y1: number, tone: number, dz = 0) => goods[name]!.push(own(kit.paint(kit.paintWear(kit.paint(kit.place(kit.refine(kit.board(w, y1 - y0 - 0.002, d + dz, { bevel: 0.007, tone: 0 }), 0.24), { at: [x, (y0 + y1) / 2, (d + dz) / 2 - 0.004] }), { tone }), { amount: 0.6, dirt: 0.5 }), { tone: -0.5, dirt: 0.6, where: ([, y]) => Math.max(0, 1 - y / 0.35) * 0.8 })));
  const left = -half - CASING.left / 2 + 0.004, right = half + CASING.right / 2 - 0.004;
  post("holz-dunkel", left, CASING.left, 0, 0.78, 0.35, 0.004);
  post("holz", left, CASING.left - 0.006, 0.78, 1.66, 0.7);
  post("dielen", left, CASING.left - 0.002, 1.66, high + 0.01, 0.2, 0.003);
  post("holz", right, CASING.right, 0, high + 0.01, 0.3);
  const lintel = kit.deform(kit.refine(kit.board(2 * half + CASING.left + CASING.right, 0.17, d + 0.02, { bevel: 0.009, tone: 0 }), 0.14), (p) => { p.y += 0.014 * (kit.noise(p.x * 3, p.y > 0 ? 1 : 4, 2) - 0.5) - 0.012 * p.x; });
  goods["holz-dunkel"]!.push(own(kit.paintWear(kit.paint(kit.place(lintel, { at: [(CASING.right - CASING.left) / 2, high + 0.09, (d + 0.02) / 2 - 0.004] }), { tone: 0.45 }), { amount: 0.65, dirt: 0.5 })));
  const clamp = kit.place(kit.refine(kit.extrude([[-0.13, -0.022], [0.13, -0.03], [0.13, 0.026], [-0.13, 0.022]], { depth: 0.006, bevel: 0.0015, segments: 1, rim: 0 }), 0.06), { at: [0.24, high + 0.085, d + 0.014], rotate: [0, 0, -6] });
  goods.gusseisen!.push(clamp, kit.place(heads(kit, [[-0.1, 0], [-0.06, 0.004], [0.06, -0.004], [0.1, 0]], 0.006, 0.0075), { at: [0.24, high + 0.085, d + 0.014], rotate: [0, 0, -6] }), heads(kit, [[left, 0.72], [left, 0.84], [left, 1.6], [left, 1.72]], d, 0.0065));
  return goods;
}

export default defineAsset({
  id: "tuer-professorenzimmer",
  budget: { triangles: 58000, size: [1.32, 2.56, 0.62], tolerance: 0.14 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.05, detail: 0.15, ground: true, wall: false });
    const frame = casing(kit), name = nameplate(kit), pins = [0.3, 2.17].map((y) => pintle(kit, 1, y, 0.12));
    return kit.group(
      ...meshes(kit, stack(frame, behind(kit, casing(kit)), { "holz-dunkel": framed(kit, HOLE, 0.1), putz: [doorstep(kit, HOLE, 0.007)], gusseisen: pins })),
      leafPivot(kit, "tuerblatt", 1,
        ...meshes(kit, stack(boards(kit), fittings(kit), ledges(kit))),
        // Eigener Knoten: So malen Flicken und Buchstaben die Fläche darunter nicht schwarz
        kit.pivot("flicken", [0, 0, 0], ...meshes(kit, stack(repairs(kit), name.board))),
        kit.pivot("name", [0, 0, 0], ...meshes(kit, name.letters)),
      ),
      ...doorTargets(kit, "hotspot-tuer-professorenzimmer", "hotspot-tuer-lehrgang"),
    );
  },
});
