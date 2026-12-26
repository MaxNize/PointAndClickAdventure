// Honors Notizen: drei Schritte, darunter sechs Striche, hinter jedem steht „Blei“. Dazu ein abgebissener Stift. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { scrawl, stroke } from "../kit/scrawl.ts";

export default defineAsset({
  id: "r02-notizen",
  budget: { triangles: 7000, size: [0.2, 0.01, 0.19], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.02, wall: false, ground: true });
    const W = 0.2, H = 0.15, bend = (x: number, y: number) => 0.0012 + 0.006 * Math.max(0, x / W + y / H - 0.55) ** 1.5 + 0.0018 * Math.max(0, kit.noise(x * 22, y * 22, 1) - 0.4), flat = (g: BufferGeometry, lift: number) => kit.place(kit.deform(g, (p) => { p.z += bend(p.x, p.y) + lift; }), { rotate: [-90, 0, 0] });
    const page = flat(kit.refine(kit.bevelBox(W, H, 0.0008, { bevel: 0 }), 0.02), 0), ink: BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) ink.push(...[stroke(kit, [[-0.09, 0.047 - i * 0.017], [-0.086, 0.055 - i * 0.017], [-0.086, 0.045 - i * 0.017]]), ...scrawl(kit, `schritt${i}`, [0.09, 0.075, 0.04][i]!, 0.0062).map((g) => kit.place(g, { at: [-0.077, 0.046 - i * 0.017, 0] }))]);
    // Sechs Versuche, sechsmal Blei, das letzte dreimal unterstrichen
    for (let i = 0; i < 6; i++) { const x = -0.088 + (i % 3) * 0.062, y = -0.022 - Math.floor(i / 3) * 0.024; ink.push(stroke(kit, [[x, y], [x + 0.0015, y + 0.013]], 0.001), ...scrawl(kit, "blei", 0.03, 0.0058).map((g) => kit.place(g, { at: [x + 0.008, y + 0.001, 0] }))); }
    for (let i = 0; i < 3; i++) ink.push(stroke(kit, [[0.042, -0.052 - i * 0.0036], [0.078, -0.05 - i * 0.004]], 0.0008));
    const pencil = kit.place(kit.lathe([[0, 0], [0.0036, 0], [0.0038, 0.07], [0.0009, 0.082], [0, 0.083]], { segments: 6, bevel: 0 }), { at: [0.062, 0.0055, 0.038], rotate: [90, 62, 0] }), blot = kit.lathe([[0, 0], [0.007, 0], [0, 0.0007]], { segments: 14, bevel: 0 });
    return kit.group(
      kit.part("r02-notizen", kit.mesh(kit.paint(page, { tone: 0.7, dirt: 0.15 }), "papier"), kit.pivot("notizen-schrift", [0, 0, 0], kit.mesh(kit.merge([...ink.map((g) => flat(g, 0.0006)), kit.place(blot, { at: [0.06, 0.0045, -0.05], scale: [1.2, 1, 0.8] })]), "tafel", { castShadow: false })), kit.mesh(kit.paint(pencil, { tone: 0.3, wear: 0.5 }), "holz")),
      kit.hotspot("hotspot-notizen", kit.place(kit.bevelBox(0.21, 0.02, 0.16, { bevel: 0 }), { at: [0, 0.01, 0] })),
    );
  },
});
