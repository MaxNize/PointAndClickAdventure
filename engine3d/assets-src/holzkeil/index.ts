// Gegenstand „Holzkeil“ (K2-R06): „Es war einmal Teil von etwas Größerem.“ Frisch und hell gesägte Schräge, dunkle alte Politur an der Stirn, ein
// halbes Dübelloch und ein abgebrochener Nagel. Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { DEEP, LONG, slope, wedge } from "./form.ts";

export default defineAsset({
  id: "holzkeil",
  budget: { triangles: 26000, size: [0.108, 0.04, 0.045], tolerance: 0.008 },
  build(kit) {
    kit.ambient({ distance: 0.015, dirt: 0.2, ground: false, wall: false });
    const raw = kit.deform(kit.refine(wedge(kit), 0.0042), (p) => {
      // Sägespuren quer über der Schräge, die Spitze ist gestaucht
      const top = Math.max(0, 1 - Math.abs(p.y - slope(p.x)) / 0.002);
      p.y += top * (0.00012 * Math.sin(p.x * 900 + p.z * 90) + 0.0005 * (kit.noise(p.x * 60, p.z * 60, 2) - 0.5)); p.x += 0.004 * Math.max(0, 1 - (p.x + LONG / 2) / 0.012) * kit.noise(p.z * 160, p.y * 90, 4);
    });
    const worn = kit.paintWear(kit.paint(raw, { tone: 0.35 }), { amount: 0.55, dirt: 0.4, radius: 0.005 });
    kit.paint(worn, { tone: 0.9, wear: 0.3, where: ([x, y], n) => (n[1] > 0.5 && y > 0.002 ? 0.75 - 0.35 * kit.noise(x * 40, 3, y * 40) : 0) });
    kit.paint(worn, { tone: -0.75, dirt: 0.5, where: ([x, y, z]) => Math.max(0, Math.min(1, (x - LONG / 2 + 0.007) / 0.003)) * (0.65 + 0.35 * kit.noise(y * 120, z * 120, 1)) });
    worn.userData.painted = true;
    const at: V3 = [-0.006, slope(-0.006) - 0.004, 0.012], nail: BufferGeometry = kit.tube([at, [-0.0055, at[1] + 0.006, 0.0122], [-0.0025, at[1] + 0.0092, 0.0128]] as V3[], 0.0011, { radial: 8, bend: 0.003 });
    const stain = kit.place(kit.lathe([[0, 0], [0.0035, 0], [0, 0.0003]], { segments: 14, bevel: 0 }), { at: [0.026, 0.012, DEEP / 2 - 0.02], rotate: [90, 0, 0] });
    return kit.group(finer(kit, "keil", 1.7, kit.mesh(worn, "holz")), kit.mesh(kit.paint(nail, { dirt: 0.9 }), "nietenstahl"), kit.mesh(stain, "tafel"));
  },
});
