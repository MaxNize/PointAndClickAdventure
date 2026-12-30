// Wasserhahn an der Rückwand der Halle: Hahn aus Guss mit Handrad, darunter ein runder Ausguss. `part:halle-hahn-tropft` ist der Tropfen am Auslauf
// (`pivot:hahn-tropfen`, fällt in `world3d/halle/dinge.json` bis ins Wasser) und das Wasser im Ausguss. Ursprung: 0,9 m über dem Boden, 0,15 m vor der Wand.
import type { BufferGeometry } from "three";
import { cast, nuts, turned } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import { shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

/** Vorderkante der Sockelplatten, Mitte des Hahns, Mündung, Ausguss (Mitte, Rand und Grund) */
const SLAB = -0.105, TAP = 0.03, MOUTH: V3 = [0, -0.062, 0.14], BOWL = { z: 0.096, r: 0.188, rim: -0.36, base: -0.478 } as const;

const at = (kit: Kit, g: BufferGeometry, p: V3, rotate: V3 = [0, 0, 0]) => kit.place(g, { at: p, rotate });

/** Rosette, Gehäuse, Auslauf */
function tap(kit: Kit): BufferGeometry[] {
  const rose = turned([[0, -0.004], [0.036, -0.004], [0.036, 0.004], [0.031, 0.009], [0.019, 0.012], [0.0145, 0.018], [0.0145, 0.045], [0, 0.045]], { segments: 22 });
  const body = turned([[0, -0.034], [0.018, -0.034], [0.021, -0.028], [0.021, -0.012], [0.017, -0.006], [0.017, 0.04], [0.021, 0.052], [0.026, 0.07], [0.027, 0.09], [0.024, 0.108], [0.016, 0.118], [0, 0.12]], { segments: 22 });
  const bonnet = kit.lathe([[0, 0], [0.021, 0], [0.021, 0.024], [0.025, 0.026], [0.025, 0.04], [0.015, 0.046], [0.012, 0.062], [0, 0.064]], { segments: 18, bevel: 0, crease: 35 });
  const spout = kit.tube([[0, TAP - 0.004, 0.02], [0, TAP - 0.008, 0.07], [0, TAP - 0.02, 0.114], [0, TAP - 0.048, 0.137], MOUTH], 0.0125, { bend: 0.02, bendSegments: 4, radial: 14, taper: (t) => 1.15 - 0.15 * t });
  const lip = kit.lathe([[0.009, -0.004], [0.0165, -0.004], [0.018, -0.001], [0.018, 0.01], [0.0165, 0.013], [0.0125, 0.015]], { segments: 18, bevel: 0, crease: 40 });
  return [cast(at(kit, rose, [0, TAP, SLAB]), { axis: 2 }), cast(at(kit, body, [0, TAP, -0.036]), { axis: 2 }), cast(at(kit, bonnet, [0, TAP + 0.014, 0.046]), { axis: 1 }), cast(spout, { wear: 0.3, rubbed: ([, y]) => (y < TAP - 0.05 ? 0.5 : 0) }), cast(at(kit, lip, MOUTH), { axis: 1 })];
}

/** Handrad mit fünf Speichen, blank von vielen Händen */
function wheel(kit: Kit): BufferGeometry {
  const y = TAP + 0.096, r = 0.042, ring = kit.tube(Array.from({ length: 30 }, (_, i): V3 => { const a = (i / 30) * 2 * Math.PI; return [Math.cos(a) * r, 0, Math.sin(a) * r]; }), 0.0062, { closed: true, radial: 9 });
  const spokes = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 2 * Math.PI + 0.3; return kit.tube([[Math.cos(a) * 0.006, 0.004, Math.sin(a) * 0.006], [Math.cos(a) * 0.024, 0.0005, Math.sin(a) * 0.024], [Math.cos(a) * r, 0, Math.sin(a) * r]], 0.0042, { radial: 7 }); });
  const hub = kit.lathe([[0, -0.03], [0.0065, -0.03], [0.0065, -0.006], [0.0115, -0.004], [0.0115, 0.009], [0.007, 0.012], [0.006, 0.017], [0, 0.018]], { segments: 12, bevel: 0, crease: 35 });
  return kit.paint(kit.place(kit.merge(ring, ...spokes, hub), { at: [0, y, 0.046], rotate: [4, 0, -3] }), { tone: -0.3, dirt: 0.25, wear: 0.4 });
}

/** Ausguss: rundes Becken mit Wulst, Rückwand gegen Spritzer, Sieb und Abfluss */
function sink(kit: Kit): Goods {
  // `under`: die Rückseite der Innenschale, liegt überall unter ihr
  const { z, r, rim, base } = BOWL, bead = 0.011, under: V2[] = [[r - 0.017, rim - 0.03], [r * 0.82 + 0.003, base + 0.031], [r * 0.6, base + 0.001], [0, base - 0.006]];
  const outer = kit.lathe([[0, base - 0.05], [0.03, base - 0.05], [0.05, base - 0.045], [0.06, base - 0.014], [r * 0.68, base - 0.004], [r * 0.9, base + 0.034], [r - 0.008, rim - 0.03], [r - 0.006, rim - 0.006], [r + bead * 0.5, rim - 0.004], [r + bead, rim + 0.004], [r + bead * 0.6, rim + 0.012], [r - 0.004, rim + 0.013], [r - 0.016, rim + 0.004], ...under], { segments: 44, bevel: 0, crease: 62 });
  const inner = kit.lathe([[0, base - 0.001], [r * 0.3, base], [r * 0.6, base + 0.006], [r * 0.82, base + 0.034], [r - 0.018, rim - 0.03], [r - 0.015, rim + 0.0045], ...under], { segments: 44, bevel: 0, crease: 80 });
  const wide = r + 0.004, back = kit.extrude([[-wide, rim - 0.05], [wide, rim - 0.05], [wide, rim + 0.1], ...kit.curve([[wide, rim + 0.1], [wide * 0.8, rim + 0.165], [0, rim + 0.2], [-wide * 0.8, rim + 0.165], [-wide, rim + 0.1]], 5).slice(1, -1), [-wide, rim + 0.1]], { depth: 0.012, bevel: 0.004, segments: 1, rim: 0 });
  const drain = kit.tube([[0, base - 0.04, z], [0, base - 0.2, z], [0, base - 0.27, z - 0.05], [0, base - 0.2, z - 0.1], [0, base - 0.26, z - 0.19]], 0.021, { bend: 0.035, bendSegments: 5, radial: 14 });
  const sieve = kit.merge(at(kit, kit.lathe([[0.033, 0], [0.033, 0.003], [0.027, 0.004], [0.026, 0.001]], { segments: 20, bevel: 0 }), [0, base, z]), ...[-0.014, 0, 0.014].map((x) => kit.place(kit.bevelBox(0.005, 0.003, 0.054, { bevel: 0, rim: 0 }), { at: [x, base + 0.0015, z] })));
  const screws = nuts([-1, 1].map((s): V3 => [s * wide * 0.8, rim + 0.1, SLAB + 0.012]), 0.008, [0, 0, 1], 0.003);
  return {
    gusseisen: [cast(at(kit, outer, [0, 0, z]), { axis: 1, wear: 0.6 }), cast(at(kit, back, [0, 0, SLAB]), { wear: 0.5 }), cast(drain, { wear: 0 }), cast(screws), cast(sieve)],
    // Innen heller, um den Abfluss ein Kalkrand
    "eisen-matt": [kit.paint(kit.paint(at(kit, inner, [0, 0, z]), { tone: 0.1, dirt: 0.25 }), { tone: -0.5, dirt: 0.8, where: ([x, , w]) => Math.max(0, 1 - Math.hypot(x, w - z) / 0.09) })],
  };
}

const drop = (kit: Kit, r: number) => kit.lathe([[0, -r], [r * 0.7, -r * 0.72], [r, 0], [r * 0.8, r * 0.62], [r * 0.36, r * 1.5], [0, r * 2.3]], { segments: 14, bevel: 0, crease: 80 });
const ripple = (kit: Kit, r: number): BufferGeometry => kit.lathe([[r - 0.004, 0], [r + 0.004, 0], [r, 0.0016]], { segments: 28, bevel: 0, crease: 80 });

export default defineAsset({
  id: "halle-hahn",
  budget: { triangles: 8000, size: [0.4, 0.92, 0.42], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ detail: 0.05, distance: 0.16, dirt: 0.1, wall: false });
    const { gusseisen = [], ...rest } = sink(kit), water = kit.lathe([[0, -0.001], [0.075, -0.001], [0.07, 0.0035], [0, 0.004]], { segments: 30, bevel: 0, crease: 80 }), wet: V3 = [0, BOWL.base + 0.003, BOWL.z + 0.012];
    return kit.group(
      ...shelve(kit, { gusseisen: [...tap(kit), ...gusseisen], ...rest, "stahl-blank": [wheel(kit)] }),
      kit.part("halle-hahn-tropft",
        kit.pivot("hahn-tropfen", MOUTH, kit.mesh(at(kit, drop(kit, 0.0072), [0, -0.012, 0]), "wasser", { castShadow: false })),
        kit.mesh(kit.merge(at(kit, water, wet), ...[0.014, 0.03, 0.05].map((r) => at(kit, ripple(kit, r), [0, wet[1] + 0.0042, MOUTH[2]]))), "wasser", { castShadow: false })),
      kit.hotspot("hotspot-hahn", kit.merge(kit.place(kit.bevelBox(0.3, 0.3, 0.25, { bevel: 0 }), { at: [0, 0.15, 0] }), kit.place(kit.bevelBox(0.42, 0.62, 0.4, { bevel: 0 }), { at: [0, -0.31, 0.09] }))),
    );
  },
});
