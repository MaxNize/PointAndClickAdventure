// Vordergrund im Salon: zwei leere Stühle zwischen Kamera und Tafel, vor allem ihre Lehnen als dunkler Umriss. Ursprung: Boden zwischen beiden,
// die Lehnen stehen zur Kamera (+Z), die Sitze zur Tafel.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { spindle } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Halbe Breite der Lehne zwischen den Pfosten, Höhe des Sitzes, Höhe der Lehne */
const HALF = 0.226, SEAT = 0.45, TOP = 0.95;
/** Kopfstück: geschweift, in der Mitte am höchsten */
const CREST: V2[] = [[-HALF, 0.82], [-0.12, 0.835], [0, 0.828], [0.12, 0.835], [HALF, 0.82], [HALF, 0.885], [0.17, 0.89], [0.1, 0.918], [0.045, 0.938], [0, TOP - 0.004], [-0.045, 0.938], [-0.1, 0.918], [-0.17, 0.89], [-HALF, 0.885]];
/** Mittelbrett in Form einer Vase */
const SPLAT: V2[] = [[-0.045, 0.5], [0.045, 0.5], [0.034, 0.54], [0.03, 0.58], [0.052, 0.64], [0.066, 0.7], [0.052, 0.76], [0.036, 0.79], [0.05, 0.835], [-0.05, 0.835], [-0.036, 0.79], [-0.052, 0.76], [-0.066, 0.7], [-0.052, 0.64], [-0.03, 0.58], [-0.034, 0.54]];

function chair(kit: Kit): { wood: BufferGeometry[]; seat: BufferGeometry } {
  const board = (outline: V2[], depth: number) => kit.place(kit.extrude(outline, { depth, bevel: 0.006, segments: 2, rim: 0 }), { at: [0, 0, -depth / 2] }), bar = (size: V3, at: V3) => kit.place(kit.board(...size, { bevel: 0.006, rim: 0 }), { at });
  const post = spindle(kit, [[0, 0], [0.019, 0], [0.021, 0.02], [0.016, 0.05], [0.023, 0.38], [0.025, 0.47], [0.018, 0.49], [0.023, 0.51], [0.019, 0.56], [0.0165, 0.7], [0.021, 0.8], [0.021, 0.885], [0.013, 0.893], [0.0195, 0.909], [0.0175, 0.927], [0.008, 0.939], [0, 0.944]], 12);
  const leg = spindle(kit, [[0, 0], [0.014, 0], [0.018, 0.025], [0.013, 0.05], [0.023, 0.34], [0.023, 0.42], [0, 0.42]], 10);
  const wood = [
    board(CREST, 0.034), board(SPLAT, 0.016), bar([2 * HALF, 0.05, 0.026], [0, 0.492, 0]), bar([2 * HALF, 0.05, 0.022], [0, 0.4, -0.41]), bar([2 * HALF, 0.024, 0.018], [0, 0.17, -0.2]),
    ...[-1, 1].flatMap((s) => [kit.place(post, { at: [s * HALF, 0, 0] }), kit.place(leg, { at: [s * (HALF - 0.01), 0, -0.41] }), bar([0.022, 0.05, 0.4], [s * (HALF - 0.004), 0.4, -0.205]), bar([0.018, 0.024, 0.4], [s * (HALF - 0.004), 0.17, -0.205])]),
  ];
  const seat = kit.deform(kit.refine(kit.bevelBox(0.44, 0.06, 0.42, { bevel: 0.022, segments: 4 }), 0.09), (p) => { if (p.y > 0) p.y += 0.018 * Math.max(0, 1 - (p.x / 0.22) ** 2) * Math.max(0, 1 - (p.z / 0.21) ** 2); });
  return { wood: wood.map((g) => edges(kit, kit.paint(g, { tone: -0.35 }), 0.45)), seat: kit.place(seat, { at: [0, SEAT, -0.205] }) };
}

export default defineAsset({
  id: "anwesen-vordergrund",
  budget: { triangles: 10000, size: [7.3, 0.95, 0.46], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.15, growth: 0, wall: false });
    const { wood, seat } = chair(kit), twice = (list: BufferGeometry[]) => [-3.4, 3.4].flatMap((x) => list.map((g) => Object.assign(kit.place(g, { at: [x, 0, 0] }), { userData: { ...g.userData } })));
    return kit.group(kit.mesh(kit.merge(twice(wood)), "holz-dunkel"), kit.mesh(kit.merge(twice([seat])), "samt"));
  },
});
