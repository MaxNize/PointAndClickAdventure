// Robe auf einem stummen Diener, an allen Kanten läuft heller Heftfaden.
// Ursprung: Mitte am Boden, die offene Front zeigt nach +Z.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import { spindle } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { leg, own, pale } from "../krankenfluegel-schreibtisch/things.ts";

const TOP = 1.335, HEM = 0.2, clamp = (v: number) => Math.min(1, Math.max(0, v)), smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
/** Mantel als offener Ring: `u` läuft von der linken Vorderkante hinten herum zur rechten, `v` von der Schulter zum Saum */
function coat(kit: Kit, u: number, v: number, out = 0): V3 {
  const gap = 0.1 + 0.16 * smooth(v * 1.3), a = Math.PI / 2 + gap + u * (2 * Math.PI - 2 * gap), fall = smooth((v - 0.05) / 0.5);
  const wide = 0.055 + 0.128 * smooth(v / 0.09) + 0.03 * fall + 0.012 * v, deep = 0.034 + 0.03 * smooth(v / 0.1) + 0.056 * fall;
  const wave = Math.sin(a * 11 + 1.3 * kit.noise(a * 1.7, v * 1.4, 3) * 4) * 0.62 + Math.sin(a * 5 + 1) * 0.38, fold = 1 + (0.015 + 0.13 * fall) * wave;
  const slope = v < 0.09 ? 0.055 * smooth(1 - Math.abs(Math.cos(a)) * 0.9) * (1 - v / 0.09) : 0;
  return [Math.cos(a) * (wide * fold + out), TOP - (TOP - HEM) * v + slope - 0.012 * kit.noise(a * 2, 7, 1) * smooth((v - 0.9) * 10), Math.sin(a) * (deep * fold + out) - 0.004];
}
/** Weiter Ärmel, oben als Kappe geschlossen, hängt leer von der Schulter und fällt nach unten auseinander */
function sleeve(kit: Kit, s: -1 | 1, t: number, v: number, out = 0): V3 {
  const a = t * Math.PI * 2, r = (0.04 + 0.034 * smooth(v * 1.1)) * Math.sqrt(clamp(0.03 + v * 13)), wave = 1 + 0.13 * v * Math.sin(a * 6 + s + 2 * kit.noise(v * 3, a, 2));
  const x = 0.166 + 0.052 * smooth(v * 2.4) + 0.012 * Math.sin(v * 5), z = 0.012 + 0.022 * v;
  return [s * (x + Math.cos(a) * (r * 0.74 * wave + out)), TOP - 0.048 - 0.6 * v - 0.055 * v * Math.max(0, Math.sin(a + 2.6)), z + Math.sin(a) * (r * 1.06 * wave + out)];
}
/** Heftstiche entlang einer Linie: 9 mm Faden, 7 mm Lücke, nie ganz gerade */
function tacking(kit: Kit, line: (t: number) => V3, long: number, seed: number): BufferGeometry[] {
  const n = Math.round(long / 0.021);
  return Array.from({ length: n }, (_, i) => { const w = (k: number) => 0.004 * (kit.noise(i * 1.7, k, seed) - 0.5) / long, a = line((i + 0.1) / n + w(1)), b = line((i + 0.68) / n + w(2)), m = line((i + 0.4) / n); return kit.tube([a, m, b], 0.00135, { radial: 3, bend: 0 }); });
}
export default defineAsset({
  id: "krankenfluegel-robe",
  budget: { triangles: 17000, size: [0.52, 1.46, 0.36], tolerance: 0.07 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.06, ground: true, wall: false });
    const robe = cloth(110, 26, (u, v) => coat(kit, u, v), 0), lining = cloth(64, 14, (u, v) => coat(kit, 1 - u, v, -0.004), 0), arms = ([-1, 1] as const).flatMap((s) => [cloth(28, 16, (t, v) => sleeve(kit, s, s > 0 ? t : 1 - t, v ** 1.6), 0), cloth(16, 5, (t, v) => sleeve(kit, s, s > 0 ? 1 - t : t, 0.55 + 0.45 * v, -0.003), 0)]);
    const dye = (g: BufferGeometry, tone: number) => own(kit.paint(kit.paint(g, { tone, dirt: 0.05 }), { tone: tone - 0.35, dirt: 0.2, where: ([, y]) => clamp((HEM + 0.12 - y) / 0.12) * 0.6 }));
    // Schalkragen: hellerer Streifen an beiden Vorderkanten und um den Nacken
    const collar = [0, 1].map((side) => cloth(4, 30, (u, v): V3 => { const w = 0.012 + 0.03 * smooth(1.15 - v), at = side ? 1 - (1 - u) * w : u * w, p = coat(kit, side ? at - 0.0015 : at + 0.0015, v * 0.985, 0.0045); return [p[0], p[1], p[2] + 0.002]; }, 0));
    const thread = [0.036, 0.964].flatMap((u, i) => tacking(kit, (t) => coat(kit, u, 0.05 + 0.92 * t, 0.0075), 1.05, i)).concat(tacking(kit, (t) => coat(kit, 0.02 + 0.96 * t, 0.965, 0.003), 1.2, 5), ([-1, 1] as const).flatMap((s, i) => tacking(kit, (t) => sleeve(kit, s, t, 0.955, 0.003), 0.4, 8 + i)));
    const post = pale(kit, spindle(kit, [[0, 0.09], [0.017, 0.09], [0.02, 0.13], [0.014, 0.16], [0.0125, 0.7], [0.0125, TOP - 0.02], [0.017, TOP + 0.02], [0.012, TOP + 0.045], [0.0155, TOP + 0.066], [0.011, TOP + 0.09], [0, TOP + 0.096]], 18), -0.15), feet = [90, 210, 330].map((deg) => { const a = (deg * Math.PI) / 180; return pale(kit, leg(kit, [Math.cos(a) * 0.012, 0.135, Math.sin(a) * 0.012], [Math.cos(a) * 0.17, 0.012, Math.sin(a) * 0.17], 0.0125), -0.2); });
    const yoke = pale(kit, kit.tube([[-0.16, TOP - 0.108, 0], [-0.1, TOP - 0.066, 0], [0, TOP - 0.03, 0], [0.1, TOP - 0.066, 0], [0.16, TOP - 0.108, 0]], 0.012, { radial: 8, bend: 0.05 }), -0.1);
    return kit.group(kit.part("r08-robe",
      kit.mesh(kit.merge(dye(robe, 0.25), dye(lining, -0.55), ...arms.map((g, i) => dye(g, i % 2 ? -0.6 : 0.2)), ...collar.map((g) => dye(g, 0.85))), "stoff"),
      kit.mesh(kit.merge(thread.map((g) => own(kit.paint(g, { tone: 0.7, dirt: 1 })))), "stein", { castShadow: false }),
      kit.mesh(kit.merge(post, ...feet, yoke), "holz"),
      kit.hotspot("hotspot-robe", kit.place(kit.bevelBox(0.5, 1.45, 0.34, { bevel: 0 }), { at: [0, 0.725, 0] })),
    ));
  },
});
