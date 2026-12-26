// Zwei gleiche Öllampen an der Rückwand, eine über dem Regal, eine über dem Sessel. Sie sind die warmen Inseln im kühlen Licht des Lagers.
// Ursprung: Wand, mittig zwischen beiden, Höhe der Flammen.
import type { BufferGeometry, Mesh } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { bead } from "../kit/mend.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Abstand von der Mitte und von der Wand */
export const LAMP = { x: 1.65, out: 0.16 } as const;

function lamp(kit: Kit, x: number) {
  const z = LAMP.out, at = (g: BufferGeometry, p: V3 = [0, 0, z]) => kit.place(g, { at: [x + p[0], p[1], p[2]] });
  const plate = at(kit.extrude([[0, -0.2], [0.045, -0.13], [0.034, 0], [0.05, 0.07], [0, 0.14], [-0.05, 0.07], [-0.034, 0], [-0.045, -0.13]], { depth: 0.012, bevel: 0.004, segments: 1, rim: 0 }), [0, -0.06, 0]);
  const arm = kit.tube([[x, -0.18, 0.01], [x, -0.215, 0.07], [x, -0.19, z], [x, -0.155, z]], 0.0085, { radial: 7, bend: 0.03 }), scroll = kit.tube([[x, -0.19, 0.05], [x, -0.1, 0.075], [x, -0.075, 0.045], [x, -0.095, 0.03]], 0.0055, { radial: 5, bend: 0.02 });
  const tank = at(kit.lathe([[0, -0.155], [0.05, -0.15], [0.066, -0.125], [0.062, -0.09], [0.03, -0.066], [0.024, -0.05], [0.031, -0.046], [0.031, -0.032], [0, -0.03]], { segments: 22, bevel: 0.002 })), wheel = kit.place(kit.lathe([[0, 0], [0.011, 0], [0.011, 0.005], [0, 0.005]], { segments: 10, bevel: 0 }), { at: [x + 0.03, -0.042, z], rotate: [0, 0, -90] });
  // Blech hinter der Flamme, wirft ihr Licht in den Raum
  const tin = at(kit.place(kit.lathe([[0, 0], [0.062, 0.016], [0.064, 0.02], [0, 0.004]], { segments: 20, bevel: 0 }), { rotate: [90, 0, 0] }), [0, 0.02, 0.035]);
  const glass = at(kit.lathe([[0.027, -0.03], [0.041, 0.0], [0.043, 0.02], [0.025, 0.07], [0.022, 0.13], [0.0205, 0.13], [0.0235, 0.07], [0.0415, 0.02], [0.0395, 0.0], [0.0255, -0.03]], { segments: 18, bevel: 0 }));
  const flame = at(kit.lathe([[0, -0.018], [0.0085, -0.006], [0.0105, 0.008], [0.006, 0.03], [0, 0.05]], { segments: 10, bevel: 0 }));
  const crack = bead(kit, [[x + 0.03, -0.15, z + 0.055], [x + 0.012, -0.12, z + 0.0655], [x + 0.022, -0.09, z + 0.0585]], { r: 0.004, low: 0.1, step: 0.02 });
  return { iron: [plate, arm, scroll, tin], brass: [tank, wheel], glass, flame, crack };
}
export default defineAsset({
  id: "professor-leuchter",
  budget: { triangles: 16000, size: [3.5, 0.4, 0.24], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.1, ground: false, wall: false });
    const all = [-LAMP.x, LAMP.x].map((x) => lamp(kit, x)), flame: Mesh = kit.mesh(kit.merge(all.map((l) => l.flame)), "leuchten-flamme", { castShadow: false });
    flame.userData.glow = 3;
    return kit.group(
      kit.mesh(cast(kit.merge(all.flatMap((l) => l.iron)), { wear: 0.6, dirt: 0.3 }), "gusseisen"), kit.mesh(kit.paint(kit.merge(all.flatMap((l) => l.brass)), { wear: 0.6, dirt: 0.3 }), "messing", { castShadow: false }),
      kit.mesh(kit.paint(kit.merge(all.map((l) => l.crack)), { tone: -0.1 }), "papier", { castShadow: false }), kit.mesh(kit.merge(all.map((l) => l.glass)), "glas-alt", { castShadow: false }), kit.pivot("flammen", [0, 0, 0], flame),
    );
  },
});
