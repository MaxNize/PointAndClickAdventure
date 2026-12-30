// Regal links an der Rückwand: oben Papierrollen und Steinzeug, in Griffhöhe Bücher mit einer Lücke, darunter Werkzeug und Kisten. Der unterste
// Boden bleibt frei für `kellerraum-glaeser`. Ursprung: Mitte der Standfläche, die Rückseite steht 10 cm vor der Wand.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { rack, scrolls, stock } from "../kit/rack.ts";
import type { V3 } from "../kit/solid.ts";
import { carton, funnel, type Goods, jar, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";
import { GAP, LEVELS, SHELF } from "./shelf.ts";

/** Spuren im Staub der Lücke in der Bücherreihe */
function dusty(kit: Kit): BufferGeometry[] {
  const y = LEVELS[GAP.level], strip = (x0: number, x1: number, z0: number, z1: number, tone: number, high: number) => kit.paint(kit.place(kit.bevelBox(x1 - x0, 0.0008, z1 - z0, { bevel: 0 }), { at: [(x0 + x1) / 2, y - 0.0095 + high, (z0 + z1) / 2] }), { tone, dirt: 0.2 });
  return [strip(GAP.from + 0.01, GAP.to - 0.02, 0.07, 0.12, 0.35, 0.0006), ...[0, 1, 2, 3, 4].map((i) => strip(GAP.from + 0.03 + i * 0.07, GAP.from + 0.035 + i * 0.07, -0.1, 0.06, 0.2, 0.0004))].map((g) => { g.userData.painted = true; return g; });
}
/** Steinzeug und Kästen ohne Schrift auf dem zweiten Boden, daneben ein Mörser */
function crude(kit: Kit): Goods {
  const y = LEVELS[1] - 0.006, at = (x: number, z: number, turn: number, goods: Goods, up = 0) => put(kit, goods, { at: [x, y + up, z], rotate: [0, turn, 0] });
  const bowl = kit.lathe([[0, 0], [0.045, 0], [0.05, 0.012], [0.036, 0.03], [0.05, 0.05], [0.072, 0.09], [0.076, 0.125], [0.066, 0.125], [0.05, 0.07], [0, 0.05]], { segments: 22, bevel: 0, crease: 40 }), pestle = kit.tube([[0, 0.055, 0], [0.085, 0.2, 0.02]] as V3[], 0.011, { radial: 8, taper: (t) => 1.6 - 0.8 * t });
  return stack(
    at(-0.6, -0.02, 0, carton(kit, { w: 0.24, h: 0.17, d: 0.26, tone: -0.3, material: "holz-dunkel" })), at(-0.58, -0.02, 6, carton(kit, { w: 0.2, h: 0.09, d: 0.2, tone: 0, ajar: 6, material: "holz" }), 0.172),
    at(-0.31, -0.03, 20, jar(kit, { r: 0.085, h: 0.27, material: "stein" })), at(-0.13, 0.02, -30, jar(kit, { r: 0.065, h: 0.2, material: "stein" })),
    at(0.08, 0.03, 0, { stein: [cast(bowl, { wear: 0.25, tone: -0.45 }), cast(pestle, { wear: 0.3, tone: -0.2 })] }), at(0.3, -0.02, 0, funnel(kit, 0.08, 0.17, "gusseisen")), at(0.52, 0, 14, jar(kit, { r: 0.09, h: 0.24 })), at(0.67, -0.05, -8, jar(kit, { r: 0.05, h: 0.29, material: "stein" })),
  );
}

export default defineAsset({
  id: "kellerraum-regal",
  budget: { triangles: 34000, size: [1.68, 2.1, 0.46], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.24, growth: 0.03, ground: true, wall: false });
    const goods = stack(
      rack(kit, SHELF), crude(kit), { papier: dusty(kit) },
      stock(kit, SHELF, [
        { level: 2, to: GAP.from, books: 1, tall: [0.2, 0.29] }, { level: 2, from: GAP.to, books: 1, tall: [0.2, 0.28] },
        { level: 3, to: -0.3, books: 1, tall: [0.16, 0.22] }, { level: 3, from: 0.36, to: 0.66, books: 1, tall: [0.16, 0.22] },
      ]),
      scrolls(kit, "rollen", [0.02, LEVELS[3] - 0.004, 0], 8, 0.3), put(kit, jar(kit, { r: 0.06, h: 0.17, material: "stein" }), { at: [-0.5, LEVELS[4] - 0.003, -0.02] }), put(kit, jar(kit, { r: 0.05, h: 0.14 }), { at: [-0.35, LEVELS[4] - 0.004, 0.01] }), scrolls(kit, "rollen-oben", [0.42, LEVELS[4] - 0.003, 0], 5, 0.3),
    );
    return kit.group(...laid(kit, goods), kit.hotspot("hotspot-regal", kit.place(kit.bevelBox(1.6, 2.1, 0.4, { bevel: 0 }), { at: [0, 1.05, 0] })));
  },
});
