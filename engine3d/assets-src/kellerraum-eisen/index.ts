// Verschluss aus Eisen: schweres Rad an einem Rohr, doppelt so dick wie die anderen. Es liegt auf dem Boden, biegt um die Ecke des Beckens
// und läuft lang nach hinten in die Rückwand des Raums (z = 0). Ursprung wie bei allen Verschlüssen, das Rohr reicht deshalb weit nach −Z.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { cast, nuts } from "../kit/fittings.ts";
import type { V3 } from "../kit/solid.ts";
import { heavy } from "../kellerraum-verschluesse/handles.ts";
import { AXIS, BODY, handle, inlet, onStem, rosette, target, uneven } from "../kellerraum-verschluesse/valve.ts";

/** Radius, Höhe der Achse über dem Boden, Lage vor Blei, Lage rechts neben dem Becken, Rückwand */
const R = 0.044, LOW = 0.078, AHEAD = 0.078, SIDE = 0.57, WALL = -2.52;
export default defineAsset({
  id: "kellerraum-eisen",
  budget: { triangles: 11500, size: [0.78, 0.48, 2.68], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.16, growth: 0.04, ground: true, wall: false });
    const pipe = kit.refine(kit.tube([BODY, [0, 0.19, AXIS], [0, LOW, AHEAD - 0.01], [0.1, LOW, AHEAD], [SIDE, LOW, AHEAD], [SIDE, LOW, WALL + 0.004]], R, { bend: 0.075, bendSegments: 7, radial: 18, crease: 60 }), 0.3);
    const body = onStem(kit, [[0, -0.056], [0.046, -0.054], [0.055, -0.036], [0.056, 0.016], [0.064, 0.02], [0.064, 0.036], [0.044, 0.042], [0.036, 0.062], [0.026, 0.066], [0.026, 0.08], [0.014, 0.084], [0.014, 0.112], [0, 0.112]], 26);
    // Flansche mit Muttern, dazu Sättel, auf denen das Rohr liegt
    const disc = (z: number, thick: number, wide: number) => kit.place(kit.lathe([[R - 0.003, 0], [wide - 0.002, 0], [wide, 0.002], [wide, thick - 0.002], [wide - 0.002, thick], [R + 0.008, thick + 0.003], [R - 0.003, thick + 0.012]], { segments: 26, bevel: 0 }), { at: [SIDE, LOW, z], rotate: [90, 0, 0] });
    const seams = [-0.42, -1.5], discs = [...seams.flatMap((z) => [disc(z + 0.001, 0.014, 0.074), kit.place(disc(0, 0.014, 0.074), { at: [SIDE * 2, 0, z - 0.001], rotate: [0, 180, 0] })]), disc(WALL, 0.018, 0.076)];
    const heads = (z: number, up: V3) => nuts(kit.ring(0.061, 6, { axis: "z", center: [SIDE, LOW, z] }), 0.0075, up);
    const saddle = (z: number) => kit.place(kit.bevelBox(0.13, 0.05, 0.05, { bevel: 0.004, segments: 1, rim: 0 }), { at: [SIDE, 0.022, z] });
    const rough = (g: BufferGeometry, wear = 0.16) => cast(g, { wear, tone: 0.1, dirt: 0.3 });
    return kit.group(
      kit.mesh(kit.merge(rough(uneven(pipe, 0.0012, 18, 3)), ...[body, inlet(kit, 0.034), ...rosette(kit, 0.034, 0.066, 6), ...discs, ...[-0.12, -0.95, -2.05].map(saddle)].map((g) => rough(g)), ...seams.map((z) => rough(heads(z + 0.015, [0, 0, 1]), 0.2)), rough(heads(WALL + 0.018, [0, 0, 1]), 0.2)), "gusseisen"),
      handle(kit, "eisen", kit.mesh(kit.merge(heavy(kit).map((g) => rough(g, 0.24))), "gusseisen")), target(kit, "eisen"),
    );
  },
});
