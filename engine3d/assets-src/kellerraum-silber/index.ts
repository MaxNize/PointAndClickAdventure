// Verschluss aus Silber: schlank und glänzend. Sein Rohr geht nicht in den Boden, sondern im Bogen über den Rand zurück ins Becken.
import { defineAsset } from "../kit/index.ts";
import { noise } from "../kit/paint.ts";
import { FRONT, WALL } from "../kellerraum-becken/levels.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";
import { hoop } from "../kellerraum-verschluesse/handles.ts";
import { AXIS, BODY, FACE, handle, inlet, onStem, rosette, target } from "../kellerraum-verschluesse/valve.ts";

const R = 0.0165, TOP = FRONT + 0.2, SPOUT = FACE - WALL - 0.075;
export default defineAsset({
  id: "kellerraum-silber",
  budget: { triangles: 7000, size: [0.194, 0.474, 0.42], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0.05, ground: false, wall: false });
    // Der Bogen als Halbkreis, die Mündung offen über dem Schlamm
    const mid = (AXIS + SPOUT) / 2, r = (AXIS - SPOUT) / 2, y = TOP - r, arc = Array.from({ length: 17 }, (_, i): [number, number, number] => { const a = (Math.PI * i) / 16; return [0, y + Math.sin(a) * r, mid + Math.cos(a) * r]; });
    const neck = kit.tube([BODY, ...arc, [0, FRONT + 0.03, SPOUT]], R, { radial: 18, crease: 60 }), lip = kit.place(kit.lathe([[R - 0.004, 0.012], [R - 0.004, -0.002], [R + 0.006, -0.002], [R + 0.007, 0.004], [R + 0.002, 0.012], [R, 0.022]], { segments: 22, bevel: 0 }), { at: [0, FRONT + 0.026, SPOUT] });
    const rings = [FRONT - 0.02, y].map((h) => kit.place(kit.lathe([[R - 0.002, -0.009], [R + 0.004, -0.006], [R + 0.006, 0], [R + 0.004, 0.006], [R - 0.002, 0.009]], { segments: 20, bevel: 0 }), { at: [0, h, AXIS] }));
    const bonnet = onStem(kit, [[0, -0.034], [0.024, -0.03], [0.03, -0.012], [0.03, 0.012], [0.022, 0.03], [0.016, 0.036], [0.019, 0.05], [0.013, 0.062], [0.0075, 0.066], [0.0075, 0.112], [0, 0.112]], 26);
    // Poliert, nur in den Kehlen angelaufen
    const silver = (g: ReturnType<typeof inlet>) => { kit.paint(g, { tone: 0.2, wear: 0.9, dirt: 0.05 }); return own(kit.paint(g, { wear: 0.3, dirt: 0.5, where: ([a, b, c]) => noise(a * 14, b * 9, c * 14, 2) - 0.62 })); };
    return kit.group(
      kit.mesh(silver(kit.merge(neck, lip, ...rings, bonnet, inlet(kit, R), ...rosette(kit, R, 0.036, 0))), "stahl-blank"),
      handle(kit, "silber", kit.mesh(silver(kit.merge(hoop(kit))), "stahl-blank")), target(kit, "silber"),
    );
  },
});
