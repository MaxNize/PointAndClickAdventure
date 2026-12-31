// Der Mopp lehnt verkehrt herum an der Wand (Kapitel 3): Stiel unten, die Fransen fallen oben über die Klemme und hängen frei.
// Ursprung: Mitte der Standfläche. Er neigt sich nach +X, dort ist die Wand.
import { defineAsset } from "../kit/index.ts";
import { type Lay, MOP, mopClamp, mopFringe } from "../kit/mop.ts";
import type { V3 } from "../kit/solid.ts";

const LEAN = 9, REACH = MOP.length + 0.05, rad = (LEAN * Math.PI) / 180, HEAD: V3 = [Math.sin(rad) * REACH, Math.cos(rad) * REACH, 0];
/** Verlauf ab der Klemme: Abstand vom Stiel und Höhe. Erst ein Stück hinaus, dann hängt alles senkrecht, unten etwas enger. */
const FALL = [[0.016, -0.01], [0.034, 0.034], [0.074, 0.03], [0.104, -0.03], [0.115, -0.12], [0.106, -0.23], [0.09, -0.36]] as const;
const over: Lay = (angle, random) => {
  const wide = 0.62 + random() * 0.42, long = 0.8 + random() * 0.24, twist = (random() - 0.5) * 0.5;
  // Das Gewicht zieht die Fransen vom Stiel weg in den Raum
  return FALL.map(([out, y], i): V3 => { const t = i / (FALL.length - 1), a = angle + twist * t, r = i < 2 ? out : out * wide; return [Math.cos(a) * r - 0.035 * t, y > 0 ? y : y * long, Math.sin(a) * r]; });
};

export default defineAsset({
  id: "kellerfluegel-mopp",
  budget: { triangles: 5000, size: [0.4, 1.5, 0.24], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.15, growth: 0.03, detail: 0.05, ground: true, wall: false });
    const random = kit.rng("kellerfluegel-mopp"), r = MOP.radius, tilt: V3 = [0, 0, -LEAN];
    const stick = kit.lathe([[0, 0], [r * 0.6, 0], [r, 0.02], [r, MOP.length], [0, MOP.length]], { segments: 12, bevel: 0, along: "y", crease: 50 });
    // Zwei blanke Stellen, wo die Hände saßen
    const worn = kit.paint(kit.paint(stick, { tone: 0.5, dirt: 0.2 }), { wear: 0.8, where: ([, y]) => Math.max(Math.exp(-(((y - 0.6) / 0.09) ** 2)), Math.exp(-(((y - 0.22) / 0.08) ** 2))) });
    const strands = mopFringe(kit, { lay: over, count: 48, seed: "kellerfluegel-mopp", thick: 0.0082, bend: 0 }).map((g) => kit.paint(g, { tone: 0.35 + random() * 0.5, dirt: 0.15 }));
    worn.userData.painted = true;
    const fringe = kit.merge(...strands); fringe.userData.painted = true;
    return kit.group(
      kit.part("k3-keller-mopp",
        kit.mesh(kit.place(worn, { rotate: tilt }), "holz"),
        kit.mesh(kit.place(kit.place(mopClamp(kit), { rotate: [180, 0, 0] }), { at: HEAD, rotate: tilt }), "gusseisen"),
        kit.mesh(kit.place(fringe, { at: HEAD }), "papier")),
      kit.hotspot("hotspot-keller-mopp", kit.place(kit.bevelBox(0.5, 1.6, 0.4, { bevel: 0, segments: 1, rim: 0 }), { at: [0.12, 0.8, 0] })),
    );
  },
});
