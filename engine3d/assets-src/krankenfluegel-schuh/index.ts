// Ein einzelner Kinderschuh aus Leder: Spitze blank gestoßen, Schnürband offen. Ursprung: Mitte der Standfläche, die Spitze zeigt schräg
// nach vorn rechts.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";

const SOLE = 0.0075;
/** Umriss der Sohle, Spitze nach +X, innen etwas gerader als außen */
const RIM = ([[0.066, 0.002], [0.058, 0.0195], [0.036, 0.0265], [0.006, 0.0225], [-0.03, 0.02], [-0.055, 0.0165], [-0.0635, 0], [-0.055, -0.0165], [-0.03, -0.0185], [0.006, -0.0185], [0.036, -0.0235], [0.058, -0.0175]] as const);
const outline = (kit: Kit, grow = 0): V2[] => kit.curve([...RIM, RIM[0]].map(([x, z]): V2 => [x + Math.sign(x) * grow, -z - Math.sign(z) * grow]), 4).slice(0, -1);

function upper(kit: Kit): BufferGeometry {
  const { egg, limb, block } = kit.sdf, { join } = kit.sculpt;
  const last = join([
    { shape: egg([0.036, 0.0135, 0.0015], [0.0305, 0.0225, 0.0255]) }, { shape: egg([0.004, 0.0215, 0.001], [0.036, 0.0235, 0.0205]), k: 0.014 },
    { shape: egg([-0.037, 0.0235, 0], [0.0255, 0.0285, 0.0195]), k: 0.012 }, { shape: limb([[-0.034, 0.034, 0], [-0.034, 0.0655, 0]], [0.0215, 0.0232]), k: 0.012 },
  ]);
  const hollow = join([{ shape: limb([[-0.034, 0.024, 0], [-0.034, 0.09, 0]], [0.018, 0.0208]) }, { shape: limb([[-0.022, 0.028, 0], [0.012, 0.024, 0]], [0.016, 0.0145]), k: 0.01 }]);
  // Schlitz für die Zunge, die Knöchel sind eingedrückt, eine Falte über den Ballen
  const slit = block([0.0015, 0.062, 0], [0.034, 0.056, 0.0125], 0.004, [0, 0, -28]), crease = (x: number, y: number) => 0.0013 * Math.exp(-(((x - 0.017 - y * 0.12) / 0.0032) ** 2)) + 0.0009 * Math.exp(-(((x - 0.0245) / 0.0026) ** 2));
  const shape = (x: number, y: number, z: number) => Math.max(last(x, y, z) + crease(x, y) + 0.0012 * (kit.noise(x * 42, y * 42, z * 42) - 0.5), -hollow(x, y, z), -slit(x, y, z), 0.0002 - y, y - 0.0655 - 0.003 * Math.sin(x * 60));
  return kit.sculpt.mesh(shape, { min: [-0.07, -0.004, -0.032], max: [0.074, 0.076, 0.034], cell: 0.0026, triangles: 3400 });
}
/** Zunge, hängt nach vorn */
const tongue = (kit: Kit): BufferGeometry => kit.deform(kit.refine(kit.place(kit.extrude(kit.roundCorners([[-0.0085, 0], [0.0085, 0], [0.0105, 0.046], [-0.0105, 0.046]], 0.006, { segments: 4 }), { depth: 0.0018, bevel: 0.0005, segments: 1, rim: 0 }), {}), 0.012), (p) => { const t = p.y / 0.046, x = p.x, n = p.z; p.z = -x; p.x = 0.0155 - 0.0265 * t + 0.021 * t ** 3 + n * 0.8; p.y = 0.036 + 0.036 * t - 0.006 * t ** 3 + n * 0.6 - 24 * x * x * 0.6; });
function laces(kit: Kit): BufferGeometry[] {
  const at = (i: number, s: number): V3 => [0.0125 - i * 0.0078, 0.0405 + i * 0.0072, s * (0.0084 + i * 0.0006)], out: BufferGeometry[] = [], line = (p: readonly V3[]) => kit.tube(p, 0.00095, { radial: 6, bend: 0.004 });
  for (let i = 0; i < 4; i++) out.push(line([at(i, -1), [at(i, 0)[0] + 0.0006, at(i, 0)[1] + 0.0042, 0], at(Math.min(3, i + 1), 1)]));
  // Enden offen, sie liegen neben dem Schuh
  out.push(kit.tube([at(3, 1), [-0.004, 0.063, 0.019], [0.002, 0.04, 0.0285], [0.012, 0.012, 0.034], [0.024, 0.0015, 0.041], [0.043, 0.0015, 0.043]], 0.00095, { radial: 6, bend: 0.012 }));
  out.push(kit.tube([at(3, -1), [-0.006, 0.065, -0.017], [0.002, 0.052, -0.0265], [0.007, 0.041, -0.0262]], 0.00095, { radial: 6, bend: 0.01 }));
  return out;
}
export default defineAsset({
  id: "krankenfluegel-schuh",
  budget: { triangles: 8000, size: [0.13, 0.077, 0.1], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ distance: 0.04, growth: 0.04, ground: true, wall: false });
    const lay = (line: V2[], deep: number, y: number, bevel: number) => kit.place(kit.extrude(line, { depth: deep, bevel, segments: 1, rim: 0 }), { at: [0, y, 0], rotate: [-90, 0, 0] });
    const hide = own(kit.paintWear(kit.paint(upper(kit), { tone: 0.5, dirt: 0.12 }), { amount: 0.6, dirt: 0.5, radius: 0.004 }));
    kit.paint(hide, { tone: 0.95, wear: 0.85, dirt: 0.1, where: ([x, y, z]) => Math.max(0, (x - 0.05 + 0.006 * kit.noise(y * 90, z * 90, 1)) / 0.012) * 0.9 });
    kit.paint(hide, { tone: -0.9, where: ([x, y, z], n) => (y > 0.012 && n[0] * (x + 0.034) + n[2] * z < -0.004 ? 1 : 0) });
    const heel = lay(outline(kit, -0.003).filter(([x]) => x < -0.012), 0.0052, 0, 0.0008);
    const goods: Goods = {
      leder: [kit.place(hide, { at: [0, SOLE, 0] }), own(kit.paint(kit.place(tongue(kit), { at: [0, SOLE, 0] }), { tone: 0.3, dirt: 0.2 })), own(kit.paintWear(kit.paint(kit.merge(lay(outline(kit, -0.0012), 0.0032, 0.0048, 0.0011), heel), { tone: -0.55, dirt: 0.3 }), { amount: 0.8, radius: 0.003 }))],
      stein: laces(kit).map((g) => own(kit.paint(kit.place(g, { at: [0, SOLE, 0] }), { tone: 0.1, dirt: 0.62 }))),
    };
    return kit.group(kit.part("r08-schuh", ...shelve(kit, put(kit, goods, { at: [0, 0.0045, 0], rotate: [0, -32, 0], scale: 1.06 })), kit.hotspot("hotspot-schuh", kit.place(kit.bevelBox(0.19, 0.15, 0.2, { bevel: 0 }), { at: [0, 0.075, 0] }))));
  },
});
