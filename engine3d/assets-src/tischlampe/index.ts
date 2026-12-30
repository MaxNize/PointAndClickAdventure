// Öllampe zwischen den Betten: Eisenfuß, Messingtank, Glaszylinder und ein gefalteter Schirm aus Pergament. Abends ist sie
// das einzige warme Licht im Zimmer. Schirm und Flamme sind eigene Knoten, `glow` blendet sie stufenlos.
// Ursprung: Mitte der Standfläche.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { arms, chimney, foot, neck, shade, tank, wire } from "./form.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "tischlampe",
  budget: { triangles: 12500, size: [0.2, 0.34, 0.2], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.08, growth: 0.05, ground: true, wall: false });
    const flame = kit.lathe([[0, 0.141], [0.006, 0.144], [0.0095, 0.153], [0.0085, 0.164], [0.0045, 0.177], [0, 0.189]], { segments: 14 }), light = { castShadow: false };
    // Griffspur am Tank, dort, wo man die Lampe seit Jahren anfasst
    const brass = kit.paint(kit.paintWear(tank(kit), { amount: 0.6, dirt: 0.55 }), { wear: 0.7, where: ([x, y, z]) => Math.max(0, 1 - Math.hypot(x - 0.03, y - 0.085, z - 0.035) / 0.03) });
    brass.userData.painted = true;
    return kit.group(
      kit.mesh(foot(kit), "gusseisen"),
      kit.mesh(brass, "messing"),
      kit.mesh(kit.merge(...neck(kit), ...arms(kit), wire(kit, 0), wire(kit, 1)), "messing", light),
      kit.mesh(kit.paint(chimney(kit), { dirt: 0.5, where: ([, y]) => Math.max(0, (y - 0.26) / 0.06) }), "glas", light),
      kit.pivot("schirm", [0, 0, 0], glow(kit.mesh(shade(false), "leuchten-gold", light), 0)),
      kit.pivot("flamme", [0, 0, 0], glow(kit.mesh(kit.merge(flame, shade(true)), "leuchten-flamme", light), 0)),
      kit.marker("light", "lampe", [0, 0.17, 0]),
      kit.marker("anchor", "docht", [0.058, 0.121, 0.038]),
    );
  },
});
