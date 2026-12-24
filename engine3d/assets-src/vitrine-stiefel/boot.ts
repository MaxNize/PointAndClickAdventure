// Der Stiefel: 82 cm lang, abgetragen, mit Kappe, Schnürung, Riemen und genageltem Rahmen. Spitze nach +X, Sohle auf y 0.
import type { BufferGeometry, Mesh } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import type { Shape } from "../kit/shapes.ts";
import { studs } from "../kit/fittings.ts";
import { border, walnut } from "../kit/joinery.ts";
import { sheet } from "../kit/showcaseParts.ts";

export function boot(kit: Kit): Mesh[] {
  const { sdf, sculpt } = kit, sole = 0.04;
  const shaft = sculpt.column([{ y: 0.1, x: 0.115, front: 0.095, back: 0.095, at: [-0.225, 0] }, { y: 0.2, x: 0.112, front: 0.09, back: 0.09, at: [-0.232, 0] }, { y: 0.3, x: 0.128, front: 0.105, back: 0.105, at: [-0.245, 0] }, { y: 0.372, x: 0.142, front: 0.118, back: 0.118, at: [-0.25, 0] }], 0.016);
  const foot = sculpt.join([
    { shape: shaft }, { shape: sdf.egg([-0.24, 0.092, 0], [0.13, 0.105, 0.1]), k: 0.05 }, { shape: sdf.egg([-0.04, 0.105, 0], [0.2, 0.105, 0.102], [0, 0, -12]), k: 0.07 },
    { shape: sdf.egg([0.17, 0.078, 0.004], [0.2, 0.082, 0.128]), k: 0.07 }, { shape: sdf.egg([0.3, 0.082, 0.008], [0.095, 0.078, 0.105]), k: 0.05 },
  ]);
  // Gehfalten über dem Spann und am Knöchel
  const crease: Shape = (x, y) => (Math.hypot(x + 0.13, y - 0.3) - 0.1) / 0.036 + 0.25 * Math.sin(x * 17);
  const worn = sculpt.drapery(foot, crease, (x, y, z) => 0.0085 * Math.exp(-((x + 0.11) ** 2 + (y - 0.17) ** 2) / 0.013) + 0.007 * Math.exp(-((x - 0.13) ** 2) / 0.003) * Math.min(1, Math.max(0, (y - 0.08) * 20)) + z * 0);
  const upper = sculpt.mesh(sculpt.join([
    { shape: worn }, { shape: sdf.limb([[-0.385, 0.366, 0.03], [-0.31, 0.374, 0.105], [-0.2, 0.374, 0.112], [-0.115, 0.37, 0.05], [-0.115, 0.37, -0.05], [-0.2, 0.374, -0.112], [-0.31, 0.374, -0.105], [-0.385, 0.366, -0.03], [-0.385, 0.366, 0.03]], [0.0125, 0.0125, 0.0125, 0.0125, 0.0125, 0.0125, 0.0125, 0.0125, 0.0125], 0.01), k: 0.01 },
    { shape: sculpt.column([{ y: 0.16, x: 0.092, front: 0.072, back: 0.072, at: [-0.235, 0] }, { y: 0.42, x: 0.128, front: 0.103, back: 0.103, at: [-0.25, 0] }], 0.02), cut: true, k: 0.006 }, { shape: sdf.block([0, sole - 0.1, 0], [1.4, 0.2, 0.6], 0.001), cut: true, k: 0.004 },
  ]), { min: [-0.44, 0, -0.17], max: [0.44, 0.41, 0.17], cell: 0.009, triangles: 2300 });
  // Leder unter 0,6 Abnutzung sieht nach Kuhfell aus, deshalb durchgehend abgetragen. Dunkel sind Gehfalten, Schaft und der Rand zur Sohle
  kit.paintWear(upper, { amount: 0.35, radius: 0.05, dirt: 0.3 });
  kit.paint(upper, { tone: -0.35, wear: 0.72 });
  kit.paint(upper, { tone: 0.35, wear: 0.95, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x - 0.36, (y - 0.12) * 1.6) * 4.5) }); kit.paint(upper, { tone: 0.1, wear: 0.85, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x + 0.36, y - 0.1) * 7) });
  kit.paint(upper, { tone: -0.95, dirt: 0.55, where: ([, y]) => 1 - (y - 0.05) * 30 }); kit.paint(upper, { tone: -0.9, where: ([, y]) => (y - 0.33) * 22 });
  const outline: V2[] = kit.curve([[-0.355, 0], [-0.325, 0.078], [-0.23, 0.106], [-0.08, 0.092], [0.08, 0.118], [0.22, 0.138], [0.34, 0.112], [0.402, 0.03], [0.39, -0.045], [0.31, -0.112], [0.18, -0.126], [0.06, -0.108], [-0.08, -0.09], [-0.23, -0.104], [-0.325, -0.078], [-0.355, 0]], 2).slice(0, -1), heel = outline.filter(([x]) => x < -0.13).concat([[-0.12, 0]]).sort((a, b) => Math.atan2(a[1], a[0] + 0.22) - Math.atan2(b[1], b[0] + 0.22));
  const flat = (o: V2[], depth: number, y: number) => kit.place(kit.extrude(o, { depth, bevel: 0.004, rim: 0, segments: 1 }), { rotate: [90, 0, 0], at: [0, y, 0] });
  /** Punkt auf dem Leder: von außen entlang der Richtung bis zur Haut, `lift` darüber. */
  const skin = (x: number, y: number, z: number, dir: V3, lift = 0.002): V3 => { let t = 0; for (let i = 0; i < 40; i++) { const gap = worn(x + dir[0] * t, y + dir[1] * t, z + dir[2] * t); if (gap < 0.0004) break; t += gap * 0.7; } return [x + dir[0] * (t - lift), y + dir[1] * (t - lift), z + dir[2] * (t - lift)]; };
  const over = (x: number, a: number, lift?: number): V3 => { const c = Math.cos(a), q = Math.sin(a); return skin(x, 0.07 + c * 0.35, q * 0.35, [0, -c, -q], lift); };
  // Kappennaht, Zunge, Schnürung mit Haken: alles liegt auf der Haut auf
  const seam = (bow: (a: number) => number, r: number, n = 13): BufferGeometry => kit.tube(Array.from({ length: n }, (_, i) => { const a = -1.5 + (3 * i) / (n - 1); return over(bow(a), a, 0.001); }), r, { radial: 5 });
  const rows = [0, 1, 2, 3], spot = (i: number, side: number): V3 => over(0.075 - i * 0.046, side * (0.42 - i * 0.03), 0.004), lace = (from: V3, to: V3): BufferGeometry => { const mid = over((from[0] + to[0]) / 2, 0, 0.007); return kit.tube([from, [(from[0] + mid[0]) / 2, (from[1] + mid[1]) / 2 + 0.006, (from[2] + mid[2]) / 2], mid, [(to[0] + mid[0]) / 2, (to[1] + mid[1]) / 2 + 0.006, (to[2] + mid[2]) / 2], to], 0.0046, { radial: 4 }); };
  const laces = rows.flatMap((i) => [lace(spot(i, -1), spot(i, 1)), ...(i < 3 ? [lace(spot(i, i % 2 ? 1 : -1), spot(i + 1, i % 2 ? -1 : 1))] : [])]);
  const eyelets = rows.flatMap((i) => [-1, 1].map((side): readonly [V3, V3] => { const p = spot(i, side); return [p, [0.1, 0.85, side * 0.5]]; }));
  // Rahmen: genähter Rand über der Sohle, darin Messingnägel, unter dem Absatz ein Eisen
  const pegs = outline.filter((_, i) => i % 2 === 0).map(([x, z]): readonly [V3, V3] => [[x * 0.982 - 0.0006, sole + 0.0015, -z * 0.955], [0, 1, 0]]);
  // Riemen mit Schnalle, Zuglasche hinten
  const strap: V3[] = Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return skin(-0.225 + c * 0.3, 0.172 + c * (c > 0 ? 0.06 : 0.022), q * 0.3, [-c, 0, -q], 0.0045); });
  const buckle = skin(-0.225, 0.172, 0.3, [0, 0, -1], 0.009);
  return [
    kit.mesh(upper, "leder"), ...[flat(outline, 0.013, sole), flat(outline.map(([x, z]): V2 => [x * 0.985, z * 0.96]), 0.012, 0.028), flat(heel, 0.016, 0.0345), flat(heel.map(([x, z]): V2 => [x * 0.99, z * 0.97]), 0.018, 0.0182)].map((g, i) => kit.mesh(walnut(kit, g, i % 2 ? -0.7 : -0.1), "holz-dunkel")),
    kit.mesh(kit.tube(strap, 0.01, { closed: true, profile: [[-0.0035, -0.019], [0.0035, -0.019], [0.0035, 0.019], [-0.0035, 0.019]], bend: 0 }), "gummi"),
    kit.mesh(kit.place(border(0.066, 0.06, 0.0095, 0.007), { at: [buckle[0], buckle[1], buckle[2] - 0.001] }), "messing"), kit.mesh(kit.place(sheet(kit, [[-0.03, -0.003], [0.026, -0.003], [0.026, 0.003], [-0.03, 0.003]], 0.005), { at: [buckle[0], buckle[1], buckle[2] + 0.002] }), "messing"),
    ...[seam((a) => 0.23 - 0.05 * Math.cos(a), 0.0036), ...laces].map((g) => kit.mesh(g, "gummi")),
    kit.mesh(studs(eyelets, 0.0085), "messing"), ...pegs.map(([p]) => kit.mesh(kit.place(kit.bevelBox(0.0065, 0.005, 0.0065, { bevel: 0 }), { at: p, rotate: [0, p[0] * 900, 0] }), "messing")),
    kit.mesh(kit.place(kit.tube([[-0.02, 0, 0], [-0.034, 0.045, 0], [-0.012, 0.07, 0], [0.012, 0.04, 0], [0.004, -0.02, 0]], 0.008, { bend: 0.03, profile: [[-0.003, -0.014], [0.003, -0.014], [0.003, 0.014], [-0.003, 0.014]] }), { at: [-0.385, 0.345, 0] }), "leder"),
  ];
}
