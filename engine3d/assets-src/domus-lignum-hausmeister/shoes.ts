// Arbeitsschuhe: knöchelhoher Schaft, Vorderkappe, Zunge, Schnürung über fünf Paar Ösen, Rahmensohle mit Absatz.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { clamp, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { mirrored, PI, SIDES, type Bones } from "./body.ts";
import { creased, curve, seam } from "./folds.ts";

const X = 0.0642;
/** Schnitte vom Schaftrand zur Spitze: vorn oben (z, y), hinten unten (z, y), halbe Breite, wie flach die Sohle */
const CUTS = [
  [0.0355, 0.139, -0.0385, 0.135, 0.0368, 0], [0.0352, 0.118, -0.0395, 0.112, 0.0362, 0], [0.0372, 0.097, -0.041, 0.086, 0.0354, 0], [0.045, 0.0805, -0.0436, 0.056, 0.0352, 0.1], [0.0562, 0.0695, -0.0452, 0.03, 0.0358, 0.45], [0.0672, 0.0612, -0.037, 0.0185, 0.0366, 0.85], [0.0782, 0.0548, -0.011, 0.0155, 0.0374, 1],
  [0.0882, 0.0494, 0.018, 0.013, 0.0392, 1], [0.0972, 0.0452, 0.046, 0.0118, 0.0404, 1], [0.1055, 0.0412, 0.071, 0.0116, 0.0396, 1], [0.1122, 0.0352, 0.0905, 0.0118, 0.0348, 1], [0.1162, 0.0275, 0.104, 0.0122, 0.0258, 1], [0.1176, 0.0205, 0.1122, 0.013, 0.0125, 1], [0.1178, 0.0175, 0.1155, 0.0142, 0.0024, 1],
] as const;
const cut = [0, 1, 2, 3, 4, 5].map((k) => keyed(CUTS.map((c, i) => [i / (CUTS.length - 1), c[k]!] as const)));
const wrinkle = creased([[0.02, 0.6, -0.024, 0.612, 0.0052, 0.0019, 0.004], [0.024, 0.655, -0.02, 0.645, 0.0052, 0.0017, -0.004], [0.034, 0.215, -0.02, 0.23, 0.0065, 0.0022, 0.004], [-0.034, 0.27, 0.016, 0.275, 0.0065, 0.002, -0.004]].map(([a, t, b, u, w, h, c]) => [a!, t! * 0.18, b!, u! * 0.18, w!, h!, c!] as const));
/** Ort auf dem rechten Schuh: `t` 0 Schaftrand, 1 Spitze; `turn` 0 vorn oben, π hinten unten */
function shoeAt(t: number, turn: number, lift = 0): Vector3 {
  const [fz, fy, bz, by, w, flat] = cut.map((f) => f(t)) as [number, number, number, number, number, number], c = Math.cos(turn), s = Math.sin(turn), under = c < 0 ? flat : 0, sq = (a: number, p: number) => Math.sign(a) * Math.abs(a) ** p, along = sq(c, 1 - 0.5 * under), across = sq(s, 1 - 0.34 * under), dy = (fy - by) / 2, dz = (fz - bz) / 2, size = Math.hypot(dy, dz) ** 2;
  // Außen etwas voller als innen, wie ein echter Leisten
  const p = v3(X + across * w * (1 + 0.035 * s * smooth(0.4, 0.8, t)), (fy + by) / 2 + along * dy, (fz + bz) / 2 + along * dz), n = v3(s / w, (c * dy) / size, (c * dz) / size).normalize();
  const cap = under ? 0 : 0.0012 * smooth(0.792, 0.802, t + 0.02 * s * s) + seam((t - 0.788 + 0.02 * s * s) * 0.17, 0.0007, 0.0011), heel = seam((t - mix(0.25, 0.46, smooth(1.3, 2.6, Math.abs(turn)))) * 0.17, 0.0007, 0.0012) * smooth(1.15, 1.4, Math.abs(turn));
  return p.addScaledVector(n, wrinkle(s * w, t * 0.18) * Math.max(0, c + 0.55) + cap + heel + 0.0011 * noise3(s * 2.2 + 3, t * 13, c * 2.2) + 0.0018 * Math.exp(-t / 0.012) + lift);
}
/** Vorderkanten der Schnürung: Winkel von der Mitte je Stelle, unten laufen sie zusammen */
const gap = (t: number): number => mix(0.3, 0.17, smooth(0, 0.6, t)), LACED = { from: 0.03, to: 0.56 } as const, ROWS = 6;
const eye = (k: number): number => mix(LACED.from + 0.05, LACED.to - 0.035, k / (ROWS - 1));

function upper(leather: Net): void {
  for (const side of SIDES) {
    const wear = (_: number, t: number) => 0.4 * smooth(0.8, 1, t) + 0.6 * smooth(0.02, 0, t);
    leather.grid(36, 62, mirrored(side, (u, v) => shoeAt(v, u * PI * 2)), { closed: true, wear });
    leather.grid(30, 2, mirrored(side, (u, v) => shoeAt(v * 0.05, u * PI * 2, -0.0045 - 0.012 * v)), { closed: true, flip: true });
    // Zwei Quartiere mit Ösen, darunter bleibt die Zunge sichtbar
    for (const hand of [1, -1]) leather.cloth(7, 30, mirrored(side, (u, v) => { const t = mix(LACED.from - 0.022, LACED.to, v), a = gap(t), k = hand > 0 ? u : 1 - u, w = mix(a, a + mix(0.62, 0.36, v), k); return shoeAt(t, hand * w, 0.0022 * smooth(1, 0.72, k) * (1 - 0.6 * smooth(0.9, 1, v)) + 0.0004 + seam((k - 0.2) * 0.022, 0.0005, 0.001)); }), { thick: 0.0018, open: "ous" });
  }
}
function lacing(cord: Net, metal: Net): void {
  for (const side of SIDES) {
    const flip = (p: Vector3) => (side > 0 ? p : p.setX(-p.x)), at = (k: number, hand: number, lift: number, inside = 0.13) => { const t = eye(k); return flip(shoeAt(t, hand * (gap(t) + inside), lift)); };
    const line = (points: Vector3[], r = 0.00155) => { const path = curve(points.map((p) => [p.x, p.y, p.z] as const)); cord.tube(4 * points.length, 5, path, () => r, { length: 0.05 }); };
    for (let k = 0; k < ROWS; k++) {
      for (const hand of [1, -1]) {
        const p = at(k, hand, 0.0024), n = at(k, hand, 0.0124).sub(p).normalize(), x = v3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x);
        metal.grid(8, 2, (u, v) => { const a = u * PI * 2, r = [0.0031, 0.0026, 0.0015][Math.round(v * 2)]!; return p.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r).addScaledVector(n, [0, 0.0009, 0.0004][Math.round(v * 2)]!); }, { closed: true });
      }
      if (k === ROWS - 1) line([at(k, -1, 0.0022), at(k, -1, 0.0042, 0), at(k, 1, 0.0042, 0), at(k, 1, 0.0022)]);
      else for (const hand of [1, -1]) line([at(k + 1, hand, 0.002), at(k + 1, hand, 0.0046 + (hand > 0 ? 0.0016 : 0), 0.02), at(k, -hand, 0.0046 + (hand > 0 ? 0.0016 : 0), 0.02), at(k, -hand, 0.002)]);
    }
  }
}
/** Rahmensohle: umlaufender Rand mit Naht, vorn flach auf dem Boden, hinten ein Absatzblock */
function soleOf(net: Net): void {
  const half = keyed([[-0.0475, 0.004], [-0.044, 0.0175], [-0.034, 0.0305], [-0.014, 0.0345], [0.012, 0.0338], [0.04, 0.0392], [0.066, 0.0415], [0.086, 0.0375], [0.104, 0.0265], [0.1145, 0.0135], [0.12, 0.004]]), top = keyed([[-0.0475, 0.0215], [-0.02, 0.0205], [0.01, 0.0172], [0.04, 0.0132], [0.075, 0.0126], [0.1, 0.0136], [0.12, 0.0165]]), low = keyed([[-0.0475, 0.0165], [-0.012, 0.0152], [0.004, 0.0122], [0.026, 0.0048], [0.042, 0.0012], [0.088, 0.0012], [0.106, 0.0042], [0.12, 0.0092]]);
  const loop = (z0: number, z1: number, grow: number, y: (z: number) => number) => (u: number) => { const a = u * PI * 2, c = Math.cos(a), z = (z0 + z1) / 2 + (c * (z1 - z0)) / 2, edge = half(clamp(z, z0, z1)); return v3(X + Math.sign(Math.sin(a)) * (edge + grow) * Math.min(1, Math.abs(Math.sin(a)) * 2.6) ** 0.8, y(z), z + c * grow); };
  const plate = (z0: number, z1: number, rings: readonly (readonly [number, (z: number) => number])[]) => { for (const side of SIDES) net.grid(48, rings.length - 1, mirrored(side, (u, v) => { const [grow, y] = rings[Math.round(v * (rings.length - 1))]!; return loop(z0, z1, grow, y)(u); }), { closed: true, wear: (_, v) => 0.5 * smooth(0.6, 0.25, v) }); };
  plate(-0.0475, 0.12, [[-0.012, top], [-0.0016, top], [-0.0009, (z) => top(z) - 0.0007], [-0.0001, (z) => top(z) + 0.0001], [0.0011, (z) => top(z) - 0.0005], [0.0014, (z) => top(z) - 0.0022], [0.0002, (z) => top(z) - 0.0028], [0.0008, (z) => mix(top(z), low(z), 0.55)], [0.0004, (z) => low(z) + 0.0006], [-0.001, low], [-0.012, low], [-0.034, low]]);
  const heel = (z: number) => low(z) + 0.0008;
  plate(-0.0472, 0.004, [[-0.0004, heel], [0.0002, (z) => heel(z) - 0.0012], [-0.0006, (z) => heel(z) - 0.0022], [-0.0005, () => 0.0052], [-0.001, () => 0.0016], [-0.002, () => 0.001], [-0.02, () => 0.001]]);
}
export function buildShoes(paint: { leather: RGB; sole: RGB; cord: RGB; metal: RGB }, bone: Bones): FreshPart[] {
  const leather = new Net("schuh", paint.leather), sole = new Net("sohle", paint.sole), cord = new Net("senkel", paint.cord), metal = new Net("oesen", paint.metal);
  upper(leather); lacing(cord, metal); soleOf(sole);
  return [leather, sole, cord, metal].map((net) => net.part([], (p) => { const n = p.x < 0 ? "l" : "r", foot = smooth(0.118, 0.068, p.y - 0.25 * Math.max(0, p.z - 0.03)), toe = smooth(0.046, 0.08, p.z) * smooth(0.075, 0.055, p.y); return [[bone(`shin_${n}`), 1 - foot], [bone(`foot_${n}`), foot * (1 - toe)], [bone(`toe_${n}`), foot * toe]]; }));
}
