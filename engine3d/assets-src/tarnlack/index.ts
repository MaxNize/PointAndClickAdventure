// Gegenstand „Tarnlack“ (Rezept aus K2-R01): „Das Glas ist voll.“ Man sieht es nur daran, dass der Pinsel an der Oberfläche aufhört und der
// Glimmer darin schwebt. Am Rand sitzt getrocknetes Eiklar. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { bottle } from "../kit/bottle.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const LINE: V2[] = [[0.028, 0], [0.034, 0.0015], [0.0365, 0.006], [0.037, 0.03], [0.0365, 0.056], [0.0335, 0.064], [0.0305, 0.068], [0.0302, 0.075]], NECK = 0.0302, TOP = 0.081;
export const LEVEL = 0.0615;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Glimmer: flache sechseckige Blättchen, jedes anders gekippt */
export function mica(kit: Kit, seed: string, many: number, place: (random: () => number) => V3, size = 0.0016): BufferGeometry {
  const random = kit.rng(seed), flake = kit.lathe([[0, 0], [1, 0], [0, 0.12]], { segments: 6, bevel: 0 });
  return own(kit.merge(...Array.from({ length: many }, () => { const r = size * (0.35 + 0.65 * random() ** 2); return kit.place(flake, { at: place(random), rotate: [random() * 180, random() * 180, random() * 90], scale: [r, r, r * (0.6 + 0.4 * random())] }); })));
}

export default defineAsset({
  id: "tarnlack",
  budget: { triangles: 20000, size: [0.082, 0.15, 0.082], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.025, dirt: 0, ground: false, wall: false });
    const jar = bottle(kit, { line: LINE, neck: NECK, top: TOP, level: LEVEL, wall: 0.0028, floor: 0.007 });
    // Nur der Rand des Spiegels steht am Glas hoch, der Lack selbst ist nicht zu sehen
    const r = jar.inner(LEVEL), rim = kit.lathe([[r - 0.005, LEVEL - 0.0006], [r - 0.0002, LEVEL + 0.0014], [r - 0.0002, LEVEL + 0.0004], [r - 0.005, LEVEL - 0.001]], { segments: 56, bevel: 0, crease: 70 });
    const flakes = mica(kit, "glimmer", 150, (random) => { const a = random() * Math.PI * 2, q = Math.sqrt(random()) * 0.031; return [Math.cos(a) * q, 0.009 + (LEVEL - 0.01) * random() ** 1.5, Math.sin(a) * q]; });
    // Pinsel: lehnt am Hals, unter dem Spiegel hört er auf
    const foot: V3 = [-0.0085, LEVEL - 0.0002, 0.004], head: V3 = [0.031, 0.148, -0.008], at = (t: number): V3 => [foot[0] + (head[0] - foot[0]) * t, foot[1] + (head[1] - foot[1]) * t, foot[2] + (head[2] - foot[2]) * t];
    const handle = own(kit.paintWear(kit.paint(kit.tube([at(0.2), at(0.6), at(1)], 0.0036, { radial: 14, bend: 0, taper: (t) => 1.1 - 0.35 * t + 0.35 * Math.sin(Math.PI * Math.min(1, t * 1.5)) }), { tone: 0.35 }), { amount: 0.5, radius: 0.004 }));
    const ferrule = kit.tube([at(0), at(0.12), at(0.215)], 0.0047, { radial: 16, bend: 0, taper: (t) => 1.1 - 0.12 * t + (Math.abs(t - 0.62) < 0.08 ? 0.12 : 0) });
    // Getrocknetes Eiklar an der Lippe: glasige Nasen
    const dried = [[0.7, 0.03], [1.25, 0.017], [2.2, 0.041], [3.9, 0.026], [5.3, 0.034]].map(([a, long], k) => kit.tube(Array.from({ length: 13 }, (_, i): V3 => { const t = i / 12, y = TOP - 0.001 - long! * t, on = y > 0.073 ? NECK + 0.0046 : jar.outer(y) + 0.0005, turn = a! + 0.05 * Math.sin(t * 5 + k); return [Math.cos(turn) * on, y, Math.sin(turn) * on]; }), 0.0021, { radial: 8, bend: 0, taper: (t) => 0.9 - 0.3 * Math.sin(Math.PI * t * 0.8) + 0.8 * Math.exp(-(((t - 0.94) / 0.07) ** 2)) }));
    const clear = kit.mesh(own(kit.paint(kit.merge(jar.glass, rim, ...dried), { dirt: 0.45, where: ([, y]) => 0.6 * Math.exp(-(((y - LEVEL) / 0.0012) ** 2)) })), "glas");
    clear.userData.refract = 0.006;
    return kit.group(clear, kit.mesh(flakes, "stahl-blank", { castShadow: false }), kit.mesh(handle, "holz"), kit.mesh(ferrule, "messing"));
  },
});
