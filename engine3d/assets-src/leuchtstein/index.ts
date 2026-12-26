// Leuchtstein aus Schwerspat und Holzkohle: im Hellen ein grauer Brocken mit aufgeschlagener Seite, im Dunkeln glüht die Druse darin.
// Er liegt in einer flachen Holzschale mit Sand, damit ihn niemand für Abfall hält. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Kristalle in der Höhlung, `grow` macht die leuchtende Fassung einen Hauch größer */
function druse(kit: Kit, grow: number): BufferGeometry {
  const random = kit.rng("druse"), out: BufferGeometry[] = [];
  for (let i = 0; i < 24; i++) {
    const a = random() * 2 * Math.PI, q = Math.sqrt(random()), u = Math.cos(a) * q * 0.036, v = Math.sin(a) * q * 0.027, long = 0.018 + 0.022 * random() * (1.25 - q), r = 0.0044 + 0.0042 * random() ** 2;
    out.push(kit.place(kit.lathe([[0, 0], [r * grow, 0], [r * grow, long * 0.68], [0, long * grow]], { segments: 6, bevel: 0, crease: 20 }), { at: [u, v, -0.02 + 0.012 * q], rotate: [90 - v * 700 + (random() - 0.5) * 26, 0, -u * 700 + (random() - 0.5) * 26] }));
  }
  return kit.merge(out);
}
const FACE = { at: [-0.012, 0.066, 0.04] as V3, rotate: [-28, -10, 0] as V3 };
function lump(kit: Kit): BufferGeometry {
  const ball = kit.lathe(Array.from({ length: 21 }, (_, i) => { const a = (Math.PI * i) / 20; return [Math.sin(a) * 0.064, -Math.cos(a) * 0.05] as const; }), { segments: 40, bevel: 0 });
  const g = kit.deform(ball, (p) => {
    const n = kit.noise(p.x * 26, p.y * 26, p.z * 26) - 0.5, fine = kit.noise(p.x * 95, p.y * 95, p.z * 95) - 0.5; p.multiplyScalar(1 + 0.42 * n + 0.09 * fine); p.x *= 1.14;
    // aufgeschlagen: vorn eingedrückt zu einer Mulde
    const u = p.x / 0.05, v = (p.y - 0.008) / 0.038, hole = Math.max(0, 1 - u * u - v * v); if (p.z > 0) p.z -= 0.052 * hole ** 0.6;
  });
  const out = kit.paint(kit.paint(kit.place(g, { at: [0, 0.058, 0] }), { tone: 0.35, dirt: 0.25 }), { tone: -1, where: ([x, y, z]) => Math.max(0, kit.noise(x * 38, y * 38, z * 38) - 0.55) * 3 });
  out.userData.painted = true;
  return out;
}

export default defineAsset({
  id: "leuchtstein",
  budget: { triangles: 8000, size: [0.21, 0.12, 0.19], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.05, wall: false, ground: true });
    const dish = kit.lathe([[0, 0], [0.07, 0], [0.096, 0.016], [0.1, 0.022], [0.096, 0.024], [0.068, 0.009], [0, 0.007]], { segments: 40, bevel: 0.0006 }), sand = kit.deform(kit.lathe([[0, 0.016], [0.05, 0.015], [0.078, 0.0135], [0, 0.008]], { segments: 30, bevel: 0 }), (p) => { p.y += 0.004 * kit.noise(p.x * 60, 1, p.z * 60) * (p.y > 0.012 ? 1 : 0); });
    const lit = kit.mesh(kit.place(druse(kit, 1.06), FACE), "leuchten-gruen", { castShadow: false }), veins = kit.mesh(kit.merge([[-0.05, 0.09, 0.03, 0.02, 0.108, 0.02], [0.05, 0.05, 0.045, 0.066, 0.08, 0.02], [-0.066, 0.045, 0.03, -0.05, 0.03, 0.045]].map(([a, b, c, d, e, f]) => kit.tube([[a!, b!, c!], [(a! + d!) / 2 + 0.006, (b! + e!) / 2 + 0.004, (c! + f!) / 2 + 0.006], [d!, e!, f!]], 0.0022, { radial: 5 }))), "leuchten-gruen", { castShadow: false });
    lit.userData.glow = 1.1; veins.userData.glow = 0.7;
    return kit.group(
      kit.mesh(kit.paint(kit.uv(dish, "grain", { along: "x" }), { tone: 0.1, wear: 0.3 }), "holz"), kit.mesh(kit.merge([kit.paint(sand, { tone: 0.6 }), lump(kit)]), "stein"), kit.mesh(kit.paint(kit.place(druse(kit, 1), FACE), { tone: 0.9, wear: 0.5 }), "stein", { castShadow: false }),
      kit.part("leuchtstein-an", lit, veins), kit.hotspot("hotspot-leuchtstein", kit.place(kit.bevelBox(0.2, 0.13, 0.18, { bevel: 0 }), { at: [0, 0.065, 0] })),
    );
  },
});
