// Der Mopp steht mitten in der Halle, aufrecht, ohne dass ihn jemand hält (Kapitel 3). Er steht auf seinen Fransen, sie liegen rundum auf dem Boden.
// Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { type Lay, MOP, mopClamp, mopFringe } from "../kit/mop.ts";

const NECK = 0.1;
/** Aus der Klemme nach außen, der Rest liegt flach und dreht sich ein Stück weiter */
const standing: Lay = (angle, random) => {
  const r = 0.095 + random() * 0.03, long = r + 0.035 + random() * 0.05, twist = (random() - 0.5) * 0.9, at = (a: number, out: number, y: number) => [Math.cos(a) * out, y, Math.sin(a) * out] as const;
  return [at(angle, 0.017, NECK + 0.004), at(angle, r * 0.62, NECK * 0.92), at(angle + twist * 0.3, r, 0.03), at(angle + twist * 0.6, r * 1.1, 0.0075), at(angle + twist, long, 0.0066)];
};

export default defineAsset({
  id: "halle-mopp",
  budget: { triangles: 12000, size: [0.34, 1.52, 0.34], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.15, growth: 0.03, detail: 0.05, ground: true, wall: false });
    const random = kit.rng("halle-mopp"), r = MOP.radius, stick = kit.lathe([[0, 0], [r * 0.95, 0], [r, 0.3], [r, MOP.length - 0.02], [r * 0.6, MOP.length - 0.003], [0, MOP.length]], { segments: 14, bevel: 0, along: "y", crease: 50 });
    // Zwei blanke Stellen, wo die Hände saßen
    const worn = kit.paint(kit.paint(stick, { tone: 0.1, dirt: 0.35 }), { wear: 0.8, where: ([, y]) => Math.max(Math.exp(-(((y - 0.82) / 0.09) ** 2)), Math.exp(-(((y - 1.2) / 0.08) ** 2))) });
    const strands = mopFringe(kit, { lay: standing, count: 34, seed: "halle-mopp", thick: 0.0062, bend: 0.02 }).map((g) => kit.paint(g, { tone: -0.25 + random() * 0.55, dirt: 0.4 }));
    worn.userData.painted = true;
    const fringe = kit.merge(...strands); fringe.userData.painted = true;
    return kit.group(kit.part("halle-mopp", kit.mesh(kit.place(worn, { at: [0, NECK + 0.012, 0] }), "holz"), kit.mesh(kit.place(mopClamp(kit), { at: [0, NECK, 0] }), "gusseisen"), kit.pivot("halle-mopp-fransen", [0, 0, 0], kit.mesh(fringe, "papier"))));
  },
});
