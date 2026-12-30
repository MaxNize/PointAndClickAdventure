// Verschluss aus Zinn: Flügelgriff, stumpf. Aus der Fuge am Gehäuse ist Schlamm gelaufen, am Rohr hinunter bis in eine kleine Lache.
import { defineAsset } from "../kit/index.ts";
import { noise } from "../kit/paint.ts";
import { film, layer } from "../kellerraum-becken/block.ts";
import { MUD, muddy, pooled, type Run, running } from "../kellerraum-becken/mud.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";
import { wings } from "../kellerraum-verschluesse/handles.ts";
import { AXIS, drain, handle, inlet, onStem, rosette, target } from "../kellerraum-verschluesse/valve.ts";

const R = 0.021;
export default defineAsset({
  id: "kellerraum-zinn",
  budget: { triangles: 8000, size: [0.26, 0.44, 0.22], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.05, ground: true, wall: false });
    const pewter = (g: ReturnType<typeof inlet>) => own(kit.paintWear(kit.paint(g, { tone: -0.05, dirt: 0.55 }), { amount: 0.5, radius: 0.01, dirt: 0.8 }));
    const body = onStem(kit, [[0, -0.04], [0.03, -0.04], [0.034, -0.034], [0.034, 0.006], [0.039, 0.01], [0.039, 0.024], [0.03, 0.03], [0.022, 0.05], [0.026, 0.054], [0.026, 0.07], [0.01, 0.074], [0.01, 0.112], [0, 0.112]], 24);
    // Schlamm legt sich um das Rohr, `u` läuft rundum in Metern. Er kommt oben aus der Fuge und hängt unten in Nasen.
    const runs: Run[] = [[0.006, 0.021, 0.235], [-0.036, 0.016, 0.13], [0.04, 0.017, 0.085], [0.07, 0.012, 0.05], [-0.066, 0.012, 0.07]];
    const coat = layer({ u: [-0.085, 0.085], v: [0, 0.25], cell: [0.0058, 0.0075], thick: (u, v) => Math.max(running(runs, u, v, 0.0125), 0.012 - v * 0.5 - Math.abs(u) * 0.05) - 0.001, at: (u, v, high) => { const a = u / (R + 0.007), wide = R - 0.0005 + 0.013 * Math.exp(-((v / 0.03) ** 2)) + high; return [Math.sin(a) * wide, 0.272 - v, AXIS + Math.cos(a) * wide]; }, flip: true });
    const pool = film([-0.12, 0.13], [-0.045, 0.16], 0.0085, () => 0, (x, z) => { const d = Math.hypot(x * 0.9 - 0.004, z - 0.042) + 1e-6; return pooled(1 - d / (0.05 + 0.055 * noise((x / d) * 1.5 + 4, 0, ((z - 0.042) / d) * 1.5 + 4, 7) + 0.015 * noise(x * 28, 0, z * 28, 8)), 0.0075); });
    return kit.group(
      kit.mesh(pewter(kit.merge(body, inlet(kit, R), ...drain(kit, R), ...rosette(kit, R, 0.05))), "eisen-matt"),
      kit.mesh(muddy(kit.merge(coat, pool)), MUD),
      handle(kit, "zinn", kit.mesh(pewter(kit.merge(wings(kit))), "eisen-matt")), target(kit, "zinn"),
    );
  },
});
