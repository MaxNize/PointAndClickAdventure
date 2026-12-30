// Rohrleiste vor dem Becken: ein Flacheisen an der Vorderwand, daran für jedes Rohr eine Schelle. Die Verschlüsse selbst sind eigene
// Assets. Ursprung: auf dem Boden unter der Vorderkante des Beckens (z = 2,45 m), Mitte der Leiste.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { cast, nuts } from "../kit/fittings.ts";
import type { V3 } from "../kit/solid.ts";
import { AXIS, FACE, RAIL, SIX } from "./valve.ts";

/** Die Assets der Verschlüsse stehen 7 cm weiter vorn */
const FRONT = -FACE, PIPE = AXIS + FRONT;

export default defineAsset({
  id: "kellerraum-verschluesse",
  budget: { triangles: 6000, size: [1.8, 0.05, 0.1], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.05, ground: false, wall: true });
    const iron: BufferGeometry[] = [kit.refine(kit.place(kit.bevelBox(1.78, 0.042, 0.007, { bevel: 0.0014, segments: 1, rim: 0 }), { at: [0, RAIL, 0.0085] }), 0.12)], bolts: V3[] = [];
    for (const x of [-0.86, -0.6, -0.3, 0, 0.3, 0.6, 0.86]) { iron.push(kit.place(kit.bevelBox(0.05, 0.062, 0.01, { bevel: 0.002, segments: 1, rim: 0 }), { at: [x, RAIL, 0.006] })); bolts.push([x, RAIL, 0.012]); }
    for (const [, x, r] of SIX) {
      if (!r) continue;
      // Bügel um das Rohr, die Laschen liegen auf der Leiste
      const wide = r + 0.0035, ear = wide + 0.016, back = 0.0135, arc = Array.from({ length: 13 }, (_, i): V3 => { const a = (Math.PI * i) / 12; return [x + Math.cos(a) * wide, RAIL, PIPE + Math.sin(a) * wide]; });
      iron.push(kit.tube([[x + ear, RAIL, back], [x + wide, RAIL, back], ...arc, [x - wide, RAIL, back], [x - ear, RAIL, back]], 0.003, { profile: [[-0.011, -0.0022], [0.011, -0.0022], [0.011, 0.0022], [-0.011, 0.0022]], normal: [0, 0, 1], crease: 30 }));
      for (const s of [-1, 1]) bolts.push([x + s * (wide + 0.0095), RAIL, back + 0.001]);
    }
    return kit.group(
      kit.mesh(kit.merge(iron.map((g) => cast(g, { wear: 0.6, tone: -0.1, dirt: 0.3 }))), "gusseisen"), kit.mesh(cast(nuts(bolts, 0.0062, [0, 0, 1]), { wear: 0.5 }), "eisen-matt"),
      kit.hotspot("hotspot-verschluesse", kit.place(kit.bevelBox(1.8, 0.46, 0.2, { bevel: 0 }), { at: [0, 0.23, 0.12] })),
    );
  },
});
