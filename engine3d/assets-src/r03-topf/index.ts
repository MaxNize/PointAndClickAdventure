// Kessel der zweiten Gruppe auf der Bank: kleiner Eisentopf auf Beinchen, daneben eine angesengte Kelle. Ursprung: Mitte der Standfläche.
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";

export default defineAsset({
  id: "r03-topf",
  budget: { triangles: 6500, size: [0.21, 0.25, 0.21], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.08, wall: false, ground: true });
    const pot = kit.lathe([[0, 0.035], [0.05, 0.038], [0.092, 0.065], [0.106, 0.105], [0.1, 0.145], [0.088, 0.168], [0.098, 0.178], [0.1, 0.184], [0.09, 0.186], [0.08, 0.17], [0.092, 0.142], [0.097, 0.105], [0.084, 0.07], [0, 0.05]], { segments: 40, bevel: 0 }), feet = [30, 150, 270].map((a) => kit.place(kit.tube([[0.066, 0.056, 0], [0.084, 0.026, 0], [0.09, 0.004, 0]], 0.0075, { radial: 7, taper: (t) => 1 - 0.3 * t }), { rotate: [0, a, 0] }));
    const bail = kit.tube([[-0.101, 0.166, 0], [-0.1, 0.19, 0.03], [-0.05, 0.215, 0.085], [0.05, 0.215, 0.085], [0.1, 0.19, 0.03], [0.101, 0.166, 0]], 0.0038, { radial: 7, bend: 0.04 }), sud = kit.lathe([[0, 0.154], [0.05, 0.154], [0.086, 0.1555], [0, 0.148]], { segments: 30, bevel: 0 });
    const ladle = kit.uv(kit.place(kit.lathe([[0, 0], [0.012, 0.004], [0.016, 0.022], [0.007, 0.04], [0.0052, 0.16], [0.0075, 0.19], [0, 0.196]], { segments: 10, bevel: 0 }), { at: [-0.02, 0.09, -0.01], rotate: [-10, 0, -34] }), "grain", { along: "y" }), foam = [[0.03, 0.02, 0.013], [0.045, -0.012, 0.009], [-0.05, 0.03, 0.011], [-0.03, 0.045, 0.008], [0.0, 0.052, 0.01], [0.06, 0.022, 0.007]].map(([x, z, r]): [V3, number] => [[x!, 0.1545, z!], r!]);
    const brew = kit.mesh(kit.merge([sud, ...foam.map(([at, r]) => kit.place(kit.lathe([[0, 0], [r, 0], [r * 0.7, r * 0.7], [0, r]], { segments: 12, bevel: 0, crease: 60 }), { at }))]), "leuchten-wasser", { castShadow: false }); brew.userData.glow = 0.22;
    return kit.group(kit.part("r03-topf", kit.mesh(kit.merge([pot, ...feet, bail].map((g) => cast(kit.paint(g, { tone: -0.5, dirt: 0.3 }), { wear: 0.5 }))), "gusseisen"), brew, kit.mesh(kit.paint(ladle, { tone: 0.2, wear: 0.4 }), "holz")));
  },
});
