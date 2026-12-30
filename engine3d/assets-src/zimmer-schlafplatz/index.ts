// Vitas Bettzeug (Kapitel 3): Laken und zweite Wolldecke, gefaltet und auf Kante gelegt. Ursprung: Mitte auf ihrer Decke.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Eine gefaltete Lage: runder Falz vorn, zur Mitte etwas eingesunken, jede liegt ein wenig anders */
const layer = (kit: Kit, [w, h, d]: V3, y: number, i: number): BufferGeometry => kit.place(kit.deform(kit.refine(kit.bevelBox(w, h, d, { bevel: h * 0.47, segments: 3, rim: 0 }), 0.07), (p) => {
  const u = p.x / (w / 2), v = p.z / (d / 2);
  p.y += 0.014 * (kit.noise(p.x * 7 + i * 3, p.z * 6, i) - 0.5) - 0.007 * Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v) - 0.006 * Math.max(0, Math.abs(v) - 0.75) * i;
  p.x += 0.014 * (kit.noise(p.z * 6, i * 5, 4) - 0.5); p.z += 0.016 * (kit.noise(p.x * 9, i, 4) - 0.5);
}), { at: [0, y + h / 2, 0], rotate: [0, i * 1.7 - 3, 0] });

export default defineAsset({
  id: "zimmer-schlafplatz",
  budget: { triangles: 16000, size: [0.4, 0.11, 0.31], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.08, growth: 0.03, detail: 0.05, ground: false, wall: false });
    const own = (g: BufferGeometry) => { g.userData.painted = true; return g; };
    const linen = kit.merge(layer(kit, [0.4, 0.024, 0.3], 0, 0), layer(kit, [0.392, 0.022, 0.292], 0.022, 1)), wool = kit.merge(layer(kit, [0.366, 0.034, 0.27], 0.042, 2), layer(kit, [0.36, 0.032, 0.262], 0.073, 3));
    // Zwei Webstreifen wie auf der Decke, auf der es liegt
    const striped = kit.paint(kit.paint(wool, { tone: -1 }), { tone: 0, where: ([x]) => ([-0.12, -0.085].some((at) => Math.abs(x - at) < 0.009) ? 1 : 0) });
    return kit.group(
      kit.part("zimmer-schlafplatz", kit.pivot("bettzeug-laken", [0, 0, 0], kit.mesh(own(kit.paint(linen, { tone: 0.45, dirt: 0.8 })), "stein")), kit.pivot("bettzeug-wolle", [0, 0, 0], kit.mesh(own(striped), "samt"))),
      kit.hotspot("hotspot-schlafplatz", kit.place(kit.bevelBox(0.46, 0.17, 0.36, { bevel: 0 }), { at: [0, 0.07, 0] })),
    );
  },
});
