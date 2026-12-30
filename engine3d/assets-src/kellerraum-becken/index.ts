// Becken im Labor: Steintrog mit niedriger Vorderwand, darin Schlamm auf vier ineinanderliegenden Gelenken. Jedes senkt ihn um eine Stufe
// (`STEPS` in levels.ts), zusammen verschwindet er unter der Bodenplatte. Ursprung: Mitte der Standfläche, +Z zeigt zum Raum.
import { defineAsset } from "../kit/index.ts";
import { noise } from "../kit/paint.ts";
import { film, layer } from "./block.ts";
import { FRONT, GROUND, HALF, INNER, LEVELS } from "./levels.ts";
import { MUD, muddy, running, surface } from "./mud.ts";
import { bed, brim, masonry } from "./stone.ts";

const DRAIN = [-0.34, 0.06] as const;

export default defineAsset({
  id: "kellerraum-becken",
  budget: { triangles: 34000, size: [1.83, 0.8, 0.95], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.35, growth: 0.03, ground: true, wall: false });
    const [x, z] = DRAIN, bars = [-0.045, -0.0225, 0, 0.0225, 0.045].map((d) => { const long = Math.sqrt(0.068 ** 2 - d * d); return kit.place(kit.bevelBox(0.009, 0.008, long * 2, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [x + d, GROUND + 0.006, z] }); });
    const frame = kit.place(kit.lathe([[0.064, 0], [0.084, 0], [0.084, 0.007], [0.08, 0.011], [0.064, 0.011]], { segments: 26, bevel: 0 }), { at: [x, GROUND, z] }), hole = kit.place(kit.lathe([[0, 0], [0.066, 0], [0.066, 0.004], [0, 0.004]], { segments: 20, bevel: 0 }), { at: [x, GROUND, z] });
    // Reste auf dem Grund, in den Winkeln am dicksten
    const rest = (a: number, b: number) => { const wall = Math.min(INNER[0] - Math.abs(a), INNER[1] - Math.abs(b)); return 0.024 * Math.exp(-((Math.max(0, wall) / 0.05) ** 2)) + (noise(a * 9, 0, b * 9, 21) - 0.6) * 0.03 - 0.02 * Math.exp(-((Math.hypot(a - x, b - z) / 0.1) ** 2)); };
    const dregs = film([-INNER[0] - 0.01, INNER[0] + 0.01], [-INNER[1] - 0.01, INNER[1] + 0.01], 0.034, bed, rest);
    // Übergelaufen: vorn drei Läufer, links ein breiter über die Wange. Beide beginnen auf dem Rand.
    const front = layer({ u: [-0.75, 0.86], v: [0, 0.34], cell: [0.009, 0.0125], thick: (u, v) => running([[-0.615, 0.02, 0.21], [-0.3, 0.012, 0.09], [-0.02, 0.016, 0.16], [0.3, 0.011, 0.24], [0.6, 0.02, 0.12]], u, v, 0.0075) - 0.0015, at: (u, v, high) => (v < 0.05 ? [u, FRONT - 0.002 + high, 0.4 + v] : [u, FRONT + 0.05 - v, HALF[1] + high]), flip: true });
    const left = layer({ u: [-0.02, 0.22], v: [0, 0.52], cell: [0.009, 0.0125], thick: (u, v) => running([[0.04, 0.03, 0.3], [0.1, 0.045, 0.47], [0.16, 0.026, 0.22]], u, v, 0.011) - 0.001, at: (u, v, high) => (v < 0.12 ? [-INNER[0] - v, brim(u) - 0.003 + high, u] : [-HALF[0] - high, brim(u) + 0.117 - v, u]) });
    const mud = kit.mesh(surface(), MUD), joints = LEVELS.map((_, i) => `schlamm-${i + 1}`);
    const nested = joints.reduceRight((inner, name, i) => kit.pivot(name, [0, i ? 0 : LEVELS[0], 0], inner), mud as ReturnType<typeof kit.pivot> | typeof mud);
    return kit.group(
      kit.mesh(kit.merge(masonry()), "stein"), kit.mesh(kit.merge(frame, ...bars), "gusseisen"), kit.mesh(hole, "gummi"),
      kit.mesh(muddy(kit.merge(dregs, front, left)), MUD), nested,
      // Bis der Raum die vier alten Schlammteile nicht mehr nennt, brauchen sie einen Knoten
      ...["schlamm-voll", "schlamm-hoch", "schlamm-halb", "schlamm-tief"].map((name) => kit.part(name)),
      kit.hotspot("hotspot-becken", kit.merge(kit.place(kit.bevelBox(1.82, 0.52, 0.92, { bevel: 0 }), { at: [0, 0.26, 0] }), kit.place(kit.bevelBox(1.82, 0.28, 0.14, { bevel: 0 }), { at: [0, 0.66, -0.39] }))),
    );
  },
});
