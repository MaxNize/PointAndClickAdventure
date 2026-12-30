// Kleine Öllampe zum Tragen: Tropfteller und Tank aus Zinkblech, ein Griff an der Seite, Glas im Drahtkorb. Der Griff ist blank vom
// Tragen. Ursprung: Mitte der Standfläche, Griff nach +X.
import type { BufferGeometry, Object3D } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";
import { smoothOutline } from "../nachttisch/kleinteile.ts";

export const HIGH = 0.318;
const PLATE: V2[] = [[0, 0], [0.066, 0], [0.071, 0.002], ...smoothOutline([[0.0745, 0.006], [0.078, 0.013], [0.0795, 0.0165]], 4), [0.0775, 0.0175], [0.073, 0.011], [0.066, 0.006], [0, 0.0055]];
const TANK: V2[] = [[0, 0.005], [0.036, 0.005], [0.04, 0.009], [0.041, 0.013], [0.0445, 0.0165], ...smoothOutline([[0.0455, 0.02], [0.0475, 0.034], [0.0462, 0.05], [0.0425, 0.06]], 6), [0.0435, 0.0625], [0.0425, 0.065], ...smoothOutline([[0.036, 0.0715], [0.0245, 0.078], [0.0195, 0.083]], 5), [0, 0.083]];
const GLASS: V2[] = [[0.0195, 0.106], [0.0215, 0.114], [0.032, 0.137], [0.0355, 0.157], [0.0325, 0.18], [0.0235, 0.206], [0.0195, 0.232], [0.0192, 0.296], [0.0212, 0.302], [0.0195, 0.302], [0.0178, 0.296], [0.0181, 0.232], [0.0221, 0.206], [0.0311, 0.18], [0.0341, 0.157], [0.0306, 0.137], [0.0201, 0.114], [0.0181, 0.106]];

/** Bandgriff mit Daumenplatte, wo die Hand sitzt bis aufs Blanke gerieben */
function grip(kit: Kit): BufferGeometry {
  const path = kit.curve([[0.045, 0.024], [0.066, 0.022], [0.0885, 0.031], [0.0945, 0.047], [0.0835, 0.061], [0.063, 0.0635], [0.041, 0.0625]], 5).map(([x, y]): V3 => [x, y, 0]);
  const strap = kit.tube(path, 0.003, { bend: 0, normal: [0, 0, 1], profile: [[-0.0014, -0.0075], [0.0014, -0.0075], [0.0021, 0], [0.0014, 0.0075], [-0.0014, 0.0075]] });
  const thumb = kit.place(kit.extrude(kit.roundCorners([[-0.013, -0.0105], [0.013, -0.0125], [0.013, 0.0125], [-0.013, 0.0105]], 0.006, { segments: 4 }), { depth: 0.0026, bevel: 0.0009, segments: 1, rim: 0 }), { at: [0.075, 0.0645, 0], rotate: [-90, 0, 0] });
  const rubbed = kit.paintWear(kit.paint(kit.merge(strap, thumb), { tone: 0.25, dirt: 0.1 }), { amount: 0.9, radius: 0.004 });
  return own(kit.paint(rubbed, { tone: 0.8, wear: 1, dirt: 0, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x - 0.084, y - 0.05) / 0.036) }));
}
/** Brenner mit Lochkranz, Dochtrad und Korb aus Draht */
function burner(kit: Kit): BufferGeometry[] {
  const collar = kit.lathe([[0, 0.081], [0.021, 0.081], [0.0235, 0.085], [0.0215, 0.089], [0.0245, 0.094], [0.0245, 0.1], [0.022, 0.106], [0.0135, 0.112], [0.006, 0.1165], [0, 0.1165]], { segments: 28, bevel: 0, crease: 40 });
  const teeth = Array.from({ length: 14 }, (_, i) => kit.place(kit.place(kit.bevelBox(0.003, 0.014, 0.0012, { bevel: 0, rim: 0 }), { at: [0, 0.112, 0.0238], rotate: [7, 0, 0] }), { rotate: [0, (i * 360) / 14, 0] }));
  const stem = kit.tube([[-0.018, 0.093, 0.01], [-0.044, 0.093, 0.026]], 0.0019, { radial: 6 }), wheel = kit.place(kit.lathe([[0, 0], [0.0088, 0], [0.0098, 0.0015], [0.0098, 0.0045], [0.0088, 0.006], [0, 0.006]], { segments: 14, bevel: 0 }), { at: [-0.044, 0.093, 0.026], up: [-0.85, 0, 0.53] });
  const ring = (r: number, y: number) => kit.tube(Array.from({ length: 24 }, (_, i): V3 => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), 0.0013, { closed: true, radial: 5, bend: 0 });
  const wires = [45, 135, 225, 315].map((deg) => { const a = (deg * Math.PI) / 180, on = kit.curve([[0.0245, 0.098], [0.036, 0.122], [0.0425, 0.157], [0.038, 0.19], [0.0275, 0.222]], 3); return kit.tube(on.map(([r, y]): V3 => [Math.cos(a) * r, y, Math.sin(a) * r]), 0.0013, { radial: 5, bend: 0 }); });
  return [collar, ...teeth, stem, wheel, ring(0.0425, 0.157), ring(0.0275, 0.222), ...wires];
}
/** Flache Flamme, breit wie der Docht */
const flame = (kit: Kit): BufferGeometry => kit.deform(kit.lathe([[0, 0.1175], [0.0062, 0.1205], [0.0098, 0.129], [0.0092, 0.14], [0.0052, 0.154], [0.0016, 0.166], [0, 0.171]], { segments: 14, bevel: 0, crease: 80 }), (p) => { p.z *= 0.55; p.x += 0.0016 * Math.sin((p.y - 0.1175) * 60); });

/** `name` benennt den Knoten der Flamme. Steht sie auf dem Tisch, zeigt ihn der Raum nur, wenn sie brennt. */
export function nightLamp(kit: Kit, name: string): Object3D[] {
  const zinc = (g: BufferGeometry, tone: number, amount: number) => own(kit.paint(kit.paintWear(kit.paint(g, { tone }), { amount, dirt: 0.55, radius: 0.005 }), { dirt: 0.55, tone: -0.45, where: ([x, y, z]) => Math.max(0, kit.noise(x * 38, y * 30, z * 38) - 0.52) * 2.2 }));
  const light = { castShadow: false }, burning = kit.mesh(flame(kit), "leuchten-flamme", light);
  burning.userData.glow = 1.15;
  return [
    kit.mesh(kit.merge(zinc(kit.lathe(PLATE, { segments: 52 }), -0.25, 0.7), zinc(kit.lathe(TANK, { segments: 52 }), -0.12, 0.6), grip(kit)), "eisen-matt"),
    kit.mesh(kit.merge(burner(kit)), "gusseisen", light),
    kit.mesh(own(kit.paint(kit.lathe(GLASS, { segments: 26, bevel: 0 }), { dirt: 0.55, where: ([, y]) => Math.max(0, (y - 0.21) / 0.07) })), "glas", light),
    kit.pivot(name, [0, 0, 0], burning),
  ];
}
