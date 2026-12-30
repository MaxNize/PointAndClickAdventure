// Dunkle Ecke hinter dem Stellschirm: Klickkörper, dazu zwei Wäschesäcke aus ungebleichtem Tuch. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";

/** Zugebundener Sack: unten breit gesackt, oben gerafft und zur Seite gekippt */
function sack(kit: Kit, at: V3, scale: number, lean: number, seed: number): BufferGeometry[] {
  const body = kit.deform(kit.refine(kit.lathe([[0, 0], [0.15, 0.004], [0.19, 0.05], [0.195, 0.14], [0.17, 0.25], [0.11, 0.33], [0.045, 0.375], [0.036, 0.39], [0.06, 0.425], [0.066, 0.45], [0, 0.44]], { segments: 26, bevel: 0, crease: 70 }), 0.075), (p) => {
    const a = Math.atan2(p.z, p.x), up = Math.max(0, (p.y - 0.2) / 0.2), r = 1 + 0.06 * Math.sin(a * 11 + seed) * Math.min(1, up) + 0.14 * (kit.noise(p.x * 7 + seed, p.y * 8, p.z * 7) - 0.5) * (p.y > 0.01 ? 1 : 0.3);
    p.x = p.x * r + lean * Math.max(0, p.y - 0.12) ** 1.4; p.z *= r * 0.9;
  });
  const cord = kit.place(kit.tube(kit.circle(0.041, 16).map(([x, z]): V3 => [x, 0, z]), 0.005, { closed: true, radial: 6 }), { at: [lean * 0.265 ** 1.4, 0.383, 0] });
  return [kit.paint(body, { tone: 0.1, dirt: 0.35 }), kit.paint(cord, { tone: -0.6, dirt: 0.6 })].map((g) => kit.place(g, { at, scale }));
}

export default defineAsset({
  id: "krankenfluegel-ecke",
  budget: { triangles: 6000, size: [0.5, 0.46, 0.8], tolerance: 0.15 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.04, wall: false, ground: true });
    return kit.group(...laid(kit, { papier: [...sack(kit, [-0.12, 0, -0.18], 1, 0.35, 1), ...sack(kit, [-0.08, 0, 0.2], 0.82, -0.3, 4)] }), kit.hotspot("hotspot-ecke", kit.place(kit.bevelBox(0.5, 1.8, 0.8, { bevel: 0 }), { at: [0, 0.9, 0] })));
  },
});
