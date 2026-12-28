// Vitas Bett. Ein altes Schulbett, in dem schon viele geschlafen haben: gedrechselte Pfosten, eine schwere Wolldecke. Abends
// liegt am Fußende das Wolltuch ihrer Mutter. Ursprung: Mitte der Standfläche, das Kopfende steht bei +X, die Wand bei −Z.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import { blanket, hollow, pillow, TOP } from "./bedding.ts";
import { bedstead } from "./frame.ts";

export default defineAsset({
  id: "bett-links",
  budget: { triangles: 92000, size: [1.76, 1.02, 1.1], tolerance: 0.12 },
  build(kit) {
    // Ohne Wand: Das Kit setzt sie bei z = 0, also mitten ins Möbel, und färbt alles dahinter schwarz. Sie steht 0,5 m hinter dem Ursprung.
    kit.ambient({ distance: 0.3, growth: 0.05, detail: 0.15, ground: true, wall: false });
    const wood = bedstead(kit);
    const slab = kit.place(kit.refine(kit.bevelBox(1.58, 0.17, 0.84, { bevel: 0.035, segments: 4 }), 0.12), { at: [0, TOP - 0.093, 0] });
    const mattress = kit.paint(kit.deform(slab, (p) => { if (p.y > TOP - 0.093) p.y -= hollow(p.x, p.z); }), { tone: -0.3, dirt: 0.85 });
    // Webstreifen quer über die Decke, dunkler Saum
    const wool = blanket(kit, -0.785, 0.4), stripe = (x: number) => [-0.62, -0.55, -0.33, 0.06, 0.27].some((at, i) => Math.abs(x - at) < (i === 1 ? 0.012 : 0.024));
    kit.paint(wool, { tone: 0.05 });
    kit.paint(wool, { tone: -0.95, where: ([x]) => (stripe(x) ? 1 : 0) });
    kit.paint(wool, { wear: 0.5, where: ([x, y, z]) => Math.max(0, 1 - Math.hypot((x - 0.1) / 0.5, (z - 0.4) / 0.12, (y - TOP) / 0.1)) });
    const sheet = kit.paint(blanket(kit, 0.36, 0.5, { hang: 0.2, lift: 0.021, seed: 3, nu: 20, nv: 70, under: {} }), { tone: 0.55 }), linen = pillow(kit, [0.52, TOP + 0.075, -0.01], 4);
    const shawl = kit.paint(blanket(kit, -0.7, -0.3, { hang: 0.2, lift: 0.024, seed: 7, nu: 56, nv: 84, under: {} }), { tone: -0.25 });
    const own = (g: BufferGeometry) => { g.userData.painted = true; return g; }, at: V3 = [0, 0, 0];
    return kit.group(
      kit.mesh(kit.merge(wood.map((g) => walnut(kit, g, -0.1))), "holz-dunkel"),
      kit.mesh(own(mattress), "stein"),
      // Leinen gibt es als Material nicht: Kalk auf `stein` ist hell, matt und rau genug dafür.
      // Eigene Knoten: Decke, Kissen und Laken liegen aufeinander und würden sich sonst schwarz verdecken.
      kit.pivot("decke", at, kit.mesh(own(wool), "samt")),
      kit.pivot("leinen", at, kit.mesh(own(kit.paint(kit.merge(sheet, linen), { tone: -0.2, dirt: 1 })), "stein")),
      // Auch das Tuch braucht den eigenen Knoten: Als festes Teil gälte seine hintere Hälfte als Inneres der Wand bei z = 0.
      kit.part("wolltuch", kit.pivot("tuch", at, kit.mesh(own(shawl), "papier"))),
    );
  },
});
