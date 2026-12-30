// Die Plakette am Fußgitter: Zinnscheibe an einer Drahtöse, in zwei Fassungen, matt und blank.
// Ursprung: Mitte der Unterkante, das Rohr des Gitters läuft 8 cm dahinter auf 16 cm Höhe.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { capitals } from "../kit/signs.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";

const R = 0.066, MID: V3 = [0.02, R + 0.002, -0.046], FACE = 0.0062;
const seat = (kit: Kit, g: BufferGeometry): BufferGeometry => kit.place(g, { at: MID, rotate: [-5, 0, 3] });
/** Scheibe mit Wulst und feiner Rille, oben die Lasche für die Öse */
function disc(kit: Kit): BufferGeometry {
  const plate = kit.place(kit.lathe([[0, 0], [R - 0.002, 0], [R, 0.002], [R, 0.0066], [R - 0.0022, 0.0088], [R - 0.0062, 0.0086], [R - 0.0078, FACE], [R - 0.0105, FACE], [R - 0.0112, FACE - 0.0007], [R - 0.0122, FACE], [0.045, FACE], [0.036, FACE], [0.027, FACE], [0.018, FACE], [0.009, FACE], [0, FACE]], { segments: 44, bevel: 0, crease: 32 }), { rotate: [90, 0, 0] });
  const lug = kit.tube(Array.from({ length: 16 }, (_, i): V3 => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * 0.0068, R + 0.0058 + Math.sin(a) * 0.0068, 0.0044]; }), 0.0024, { closed: true, radial: 7, bend: 0 });
  return kit.merge(plate, lug);
}
const text = (kit: Kit, up = FACE): BufferGeometry => kit.merge(capitals(kit, { text: "REDIRE", at: [0, 0.0045], size: 0.0178 }, up), capitals(kit, { text: "CINIS", at: [0, -0.0225], size: 0.0178 }, up));
/** Drahtöse von der Lasche um das Gitterrohr */
const wire = (kit: Kit): BufferGeometry => kit.tube([[0.017, 0.137, -0.043], [0.0165, 0.147, -0.05], [0.0165, 0.166, -0.07], [0.0168, 0.1725, -0.08], [0.0172, 0.166, -0.091], [0.0178, 0.156, -0.0925], [0.0182, 0.147, -0.082], [0.0186, 0.142, -0.056], [0.0188, 0.136, -0.0405]], 0.0016, { radial: 6, bend: 0.006 });

export default defineAsset({
  id: "krankenfluegel-plakette",
  budget: { triangles: 10000, size: [0.14, 0.175, 0.06], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.03, growth: 0.04, ground: false, wall: false });
    const cloudy = (p: V3, k: number) => kit.noise(p[0] * 34 + k, p[1] * 34, p[2] * 34);
    const dull = own(kit.paint(kit.paint(seat(kit, disc(kit)), { tone: -0.92, dirt: 0.75 }), { tone: -0.55, dirt: 0.4, where: (p) => Math.max(0, cloudy(p, 2) - 0.58) * 3 })), faint = own(kit.paint(seat(kit, text(kit, FACE - 0.0029)), { tone: -0.92, dirt: 0.75 }));
    // Blank in der Mitte, in Rille und Rand bleibt das Dunkle stehen
    const bright = own(kit.paint(kit.paint(kit.paintWear(seat(kit, disc(kit)), { amount: 0.7, dirt: 0.5, radius: 0.003 }), { tone: 0.35, wear: 0.4 }), { tone: -0.8, dirt: 0.7, where: (p) => { const r = Math.hypot(p[0] - MID[0], p[1] - MID[1]); return Math.max(0, Math.min(1, (r - 0.05 + 0.02 * (cloudy(p, 5) - 0.5)) / 0.012)) * (r < R - 0.004 ? 0.95 : 0.35); } }));
    return kit.group(kit.part("r08-plakette",
      kit.mesh(own(kit.paint(wire(kit), { tone: -0.2 })), "gusseisen"),
      kit.part("plakette-matt", kit.mesh(kit.merge(dull, faint), "eisen-matt")),
      kit.part("plakette-blank", kit.mesh(bright, "eisen-matt"), kit.mesh(own(kit.paint(seat(kit, text(kit)), { tone: -0.6 })), "tafel", { castShadow: false })),
    ), kit.hotspot("hotspot-plakette", kit.place(kit.bevelBox(0.18, 0.2, 0.09, { bevel: 0 }), { at: [0.01, 0.09, -0.03] })));
  },
});
