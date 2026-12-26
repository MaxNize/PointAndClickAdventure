// Eisenspäne, die das Klärwasser aus Honors Blei geholt hat: rostiges Häufchen auf einem Filterpapier. Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";

export default defineAsset({
  id: "r02-spaene",
  budget: { triangles: 3500, size: [0.14, 0.03, 0.14], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.03, wall: false, ground: true });
    const random = kit.rng("spaene"), paper = kit.deform(kit.lathe([[0, 0.0008], [0.03, 0.0008], [0.055, 0.0012], [0.068, 0.002], [0.068, 0.0028], [0.03, 0.0018], [0, 0.0018]], { segments: 28, bevel: 0 }), (p) => { const a = Math.atan2(p.z, p.x), r = Math.hypot(p.x, p.z); p.y += 0.1 * r * r * Math.max(0, Math.sin(a * 4 + 1)) * 8 * r; });
    const curls = Array.from({ length: 90 }, () => { const a = random() * 7, q = random() ** 0.8 * 0.042, s = 0.004 + random() * 0.008; return kit.place(kit.bevelBox(s * 1.8, 0.0009, 0.0024, { bevel: 0 }), { at: [Math.cos(a) * q, 0.003 + 0.018 * (1 - q / 0.045) * random(), Math.sin(a) * q], rotate: [random() * 70 - 35, random() * 180, random() * 60 - 30] }); });
    const heap = kit.deform(kit.lathe([[0, 0.016], [0.014, 0.013], [0.032, 0.005], [0.041, 0.002], [0, 0.001]], { segments: 22, bevel: 0 }), (p) => { p.y *= 0.75 + 0.5 * kit.noise(p.x * 120, 1, p.z * 120); });
    return kit.group(kit.part("r02-spaene", kit.mesh(kit.paint(paper, { tone: 0.55, dirt: 0.3 }), "papier"), kit.mesh(kit.merge([heap, ...curls].map((g) => kit.paint(g, { dirt: 0.55 + random() * 0.4, tone: -0.5 + random() * 0.6 }))), "nietenstahl")), kit.hotspot("hotspot-spaene", kit.place(kit.bevelBox(0.13, 0.035, 0.11, { bevel: 0 }), { at: [0, 0.0175, 0] })));
  },
});
