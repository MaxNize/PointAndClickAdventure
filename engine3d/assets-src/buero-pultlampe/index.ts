// Öllampe auf dem Pult von Ordo Cera: runder Fuß, schlanke Säule, darauf Tank, Brenner und Glas. Hoch genug, dass sie über die Hände scheint.
// Die Flamme (`part:pultlampe-brennt`) zeigt das Signal `pultlampe`, das auch das Licht schaltet. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { smoothOutline } from "../nachttisch/kleinteile.ts";

/** Mitte der Flamme über der Platte, `pultlampe` in lights.json steht am selben Ort */
export const FLAME = 0.37;
const HIGH = 0.5, own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const FOOT: V2[] = [[0, 0], [0.078, 0], [0.081, 0.002], [0.081, 0.009], [0.077, 0.013], [0.071, 0.0145], ...smoothOutline([[0.069, 0.018], [0.05, 0.027], [0.03, 0.034], [0.019, 0.045]], 8), [0.0215, 0.048], [0.0215, 0.053], [0.0165, 0.056], [0, 0.056]];
const HEAD: V2[] = [[0, 0.206], [0.0155, 0.206], [0.0195, 0.21], [0.0195, 0.214], [0.0145, 0.217], [0.0145, 0.222], ...smoothOutline([[0.023, 0.228], [0.045, 0.24], [0.054, 0.257], [0.0535, 0.271], [0.044, 0.287], [0.026, 0.295]], 14), [0.0235, 0.3], [0, 0.3]];
const COLLAR: V2[] = [[0, 0.298], [0.0215, 0.298], [0.0245, 0.302], [0.0225, 0.306], [0.0262, 0.312], [0.0262, 0.318], [0.0225, 0.324], [0.0145, 0.33], [0.0072, 0.336], [0, 0.336]];
const GLASS: V2[] = [...smoothOutline([[0.0205, 0.322], [0.0235, 0.332], [0.034, 0.353], [0.037, 0.373], [0.033, 0.397], [0.0235, 0.424], [0.02, 0.45], [0.0198, HIGH - 0.008]], 20), [0.0222, HIGH], [0.0206, HIGH], ...smoothOutline([[0.0184, HIGH - 0.008], [0.0186, 0.45], [0.0221, 0.424], [0.0316, 0.397], [0.0356, 0.373], [0.0326, 0.353], [0.0221, 0.332], [0.0191, 0.322]], 20)];

/** Schaft mit Hohlkehlen, wie eine kleine Säule */
const shaft = (kit: Kit): BufferGeometry => kit.deform(kit.lathe([[0, 0.054], [0.0128, 0.054], ...Array.from({ length: 9 }, (_, i): V2 => [0.0128 - i * 0.0004, 0.06 + i * 0.0178]), [0.0096, 0.208], [0, 0.208]], { segments: 60, bevel: 0, crease: 60 }), (p) => {
  if (p.y < 0.0605 || p.y > 0.202) return;
  const k = 1 - 0.09 * (0.5 + 0.5 * Math.cos(Math.atan2(p.z, p.x) * 12));
  p.x *= k; p.z *= k;
});
/** Dochtrad, Zackenkranz unter dem Glas und ein Ring am Tank */
function fittings(kit: Kit): BufferGeometry[] {
  const teeth = Array.from({ length: 16 }, (_, i) => kit.place(kit.place(kit.bevelBox(0.003, 0.015, 0.0011, { bevel: 0, rim: 0 }), { at: [0, 0.3305, 0.0252], rotate: [6, 0, 0] }), { rotate: [0, (i * 360) / 16, 0] }));
  const wheel = kit.place(kit.lathe([[0, 0], [0.0088, 0], [0.0098, 0.0014], [0.0098, 0.0044], [0.0088, 0.0058], [0, 0.0058]], { segments: 18, bevel: 0 }), { at: [0.046, 0.311, 0.027], up: [0.86, 0, 0.5] });
  const hoop = Array.from({ length: 40 }, (_, i): V3 => { const a = (i / 40) * Math.PI * 2; return [Math.cos(a) * 0.0543, 0.264, Math.sin(a) * 0.0543]; });
  return [...teeth, wheel, kit.tube([[0.018, 0.311, 0.0105], [0.047, 0.311, 0.0275]], 0.0018, { radial: 7 }), kit.tube(hoop, 0.0016, { closed: true, radial: 6, bend: 0 })];
}
const flame = (kit: Kit): BufferGeometry => kit.deform(kit.lathe([[0, 0.339], [0.0066, 0.342], [0.0105, 0.351], [0.0099, 0.363], [0.0057, 0.38], [0.0018, 0.394], [0, 0.4]], { segments: 16, bevel: 0, crease: 80 }), (p) => { p.z *= 0.55; p.x += 0.0015 * Math.sin((p.y - 0.339) * 55); });

export default defineAsset({
  id: "buero-pultlampe",
  budget: { triangles: 9000, size: [0.165, HIGH, 0.165], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.07, growth: 0.05, ground: true, wall: false });
    const polished = (g: BufferGeometry, tone = 0) => own(kit.paint(kit.paintWear(kit.paint(g, { tone }), { amount: 0.4, dirt: 0.75, radius: 0.007 }), { dirt: 0.45, tone: tone - 0.4, where: ([x, y, z]) => Math.max(0, kit.noise(x * 34, y * 28, z * 34) - 0.55) * 1.9 }));
    const quiet = { castShadow: false }, burning = kit.mesh(flame(kit), "leuchten-flamme", quiet);
    burning.userData.glow = 1.15;
    return kit.group(
      finer(kit, "metall", 2.6, kit.mesh(kit.merge(polished(kit.lathe(FOOT, { segments: 48, bevel: 0 })), polished(shaft(kit), 0.1), polished(kit.lathe(HEAD, { segments: 48, bevel: 0 })), ...[kit.lathe(COLLAR, { segments: 32, bevel: 0, crease: 40 }), ...fittings(kit)].map((g) => polished(g, -0.25))), "stahl-blank")),
      kit.mesh(own(kit.paint(kit.lathe(GLASS, { segments: 26, bevel: 0 }), { dirt: 0.4, where: ([, y]) => Math.max(0, (y - 0.43) / 0.07) })), "glas", quiet),
      kit.part("pultlampe-brennt", burning),
      kit.marker("light", "pultlampe", [0, FLAME, 0]),
    );
  },
});
