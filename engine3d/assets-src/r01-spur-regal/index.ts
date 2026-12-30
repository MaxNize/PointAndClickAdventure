// Spur am Regal: ein ausgezogenes Ablagebrett unter dem Boden mit der Reling, voller Staub, darin ein scharf begrenzter Kreis. Später steht dort
// ein Mörser aus Eisen.
import type { Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { Kit } from "../kit/types.ts";
import { dust, ragged } from "../r01-spur-pult/film.ts";

const BOARD = [0.29, 0.17] as const, MID = 0.022, RING = 0.052;
function tray(kit: Kit, clean: number): Object3D[] {
  const [w, d] = BOARD, board = kit.refine(kit.bevelBox(w, 0.016, d, { bevel: 0.0025, segments: 1, rim: 0 }), 0.05), lip = kit.bevelBox(w + 0.012, 0.026, 0.014, { bevel: 0.003, segments: 1, rim: 0 }), knob = kit.lathe([[0, 0], [0.006, 0], [0.005, 0.008], [0.011, 0.014], [0.012, 0.02], [0.007, 0.025], [0, 0.026]], { segments: 18, bevel: 0 });
  const edge = ragged(kit, [w, d], 0.034, 5), field = dust(kit, { size: BOARD, step: 0.0032, high: 0.0011, ground: () => 0, amount: (x, z) => Math.min(edge(x, z), (Math.hypot(x, z) - clean) / 0.004) }, 8);
  return [
    kit.mesh(walnut(kit, kit.merge(kit.place(board, { at: [0, -0.008, MID] }), kit.place(lip, { at: [0, -0.011, MID + d / 2 + 0.006] })), -0.1), "holz-dunkel"),
    kit.mesh(kit.place(field, { at: [0, 0, MID] }), "stein", { castShadow: false }), kit.mesh(cast(kit.place(knob, { at: [0, -0.011, MID + d / 2 + 0.012], rotate: [90, 0, 0] })), "messing"),
  ];
}
function mortar(kit: Kit): Object3D[] {
  const bowl = kit.lathe([[0, 0], [0.05, 0], [0.0525, 0.006], [0.046, 0.014], [0.034, 0.022], [0.043, 0.04], [0.056, 0.062], [0.06, 0.066], [0.0575, 0.07], [0.062, 0.09], [0.071, 0.104], [0.073, 0.109], [0.068, 0.111], [0.057, 0.098], [0.045, 0.05], [0, 0.038]], { segments: 44, bevel: 0.0008 });
  const pestle = kit.place(kit.lathe([[0, 0], [0.013, 0.003], [0.018, 0.013], [0.0135, 0.028], [0.0085, 0.05], [0.0078, 0.1], [0.012, 0.128], [0.0105, 0.144], [0.0055, 0.15], [0, 0.151]], { segments: 20, bevel: 0 }), { at: [-0.018, 0.046, 0.004], rotate: [10, 0, -34] });
  const ears = [-1, 1].map((s) => kit.tube([[s * 0.057, 0.062, 0], [s * 0.074, 0.066, 0], [s * 0.076, 0.084, 0], [s * 0.064, 0.09, 0]], 0.0048, { radial: 8, bend: 0.008 }));
  return [kit.mesh(cast(kit.merge(bowl, ...ears), { wear: 0.7, dirt: 0.45 }), "gusseisen"), kit.mesh(cast(pestle, { wear: 0.8, dirt: 0.2 }), "eisen-matt")];
}

export default defineAsset({
  id: "r01-spur-regal",
  budget: { triangles: 40000, size: [0.31, 0.21, 0.21], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ distance: 0.08, ground: false, detail: 0.05 });
    const thing = kit.group(...mortar(kit));
    thing.position.set(0, 0.0004, MID); thing.rotation.y = 0.5;
    return kit.group(
      kit.part("staub-im-regal", ...tray(kit, RING)), kit.part("moerser-im-regal", ...tray(kit, RING - 0.002), thing),
      kit.hotspot("hotspot-spur-regal", kit.place(kit.bevelBox(0.3, 0.18, 0.12, { bevel: 0 }), { at: [0, 0.07, 0.01] })),
    );
  },
});
