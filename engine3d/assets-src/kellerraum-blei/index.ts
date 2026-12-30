// Verschluss aus Blei: dicker gegossener Klumpen als Griff, wulstige Lötstellen, alles weich, stumpf und ohne einen Kratzer.
import { defineAsset } from "../kit/index.ts";
import { AXIS, BODY, drain, handle, inlet, onStem, rosette, target, uneven } from "../kellerraum-verschluesse/valve.ts";
import { lump } from "../kellerraum-verschluesse/handles.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";

const R = 0.033;
export default defineAsset({
  id: "kellerraum-blei",
  budget: { triangles: 6000, size: [0.2, 0.45, 0.2], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.05, ground: true, wall: false });
    const dull = (g: ReturnType<typeof inlet>, seed: number) => own(kit.paint(uneven(g, 0.0014, 22, seed), { tone: -1, wear: 0.25, dirt: 0.6 }));
    const body = onStem(kit, [[0, -0.05], [0.026, -0.046], [0.042, -0.03], [0.048, -0.004], [0.043, 0.022], [0.031, 0.04], [0.026, 0.056], [0.02, 0.066], [0.018, 0.112], [0, 0.112]], 24);
    // Lötwulst: das Rohr ist dort dick wie ein Knoten
    const joint = (y: number, wide: number, high: number) => kit.place(kit.lathe([[R - 0.003, -high], [R + wide * 0.45, -high * 0.62], [R + wide, 0], [R + wide * 0.45, high * 0.62], [R - 0.003, high]], { segments: 22, bevel: 0, crease: 80 }), { at: [0, y, AXIS] });
    return kit.group(
      kit.mesh(kit.merge([body, joint(BODY[1] - 0.075, 0.012, 0.028), joint(0.075, 0.011, 0.034), inlet(kit, R), ...drain(kit, R, 0.008), ...rosette(kit, R, 0.054, 0)].map((g, i) => dull(g, i))), "eisen-matt"),
      handle(kit, "blei", kit.mesh(dull(kit.merge(lump(kit)), 20), "eisen-matt")), target(kit, "blei"),
    );
  },
});
