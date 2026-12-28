// Hose mit geradem Bein, Bügelfalte und einem Knick über dem Schuh, dazu glatte, knöchelhohe Schuhe mit Rahmen, Sohle und Absatz.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { clamp, keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { groove } from "./cut.ts";

const HIP = 0.0615, bump = (y: number, at: number, w: number) => Math.exp(-(((y - at) / w) ** 2));
const fore = keyed([[0.075, 0.0425], [0.11, 0.0395], [0.15, 0.0375], [0.28, 0.0365], [0.42, 0.0385], [0.54, 0.0435], [0.65, 0.043], [0.8, 0.0445], [0.95, 0.049], [1.05, 0.05]]), aft = keyed([[0.075, 0.043], [0.11, 0.041], [0.15, 0.0395], [0.28, 0.0415], [0.4, 0.0435], [0.54, 0.042], [0.65, 0.0435], [0.8, 0.049], [0.95, 0.056], [1.05, 0.0555]]), wide = keyed([[0.075, 0.0375], [0.11, 0.0355], [0.15, 0.0345], [0.28, 0.0355], [0.42, 0.0375], [0.54, 0.0395], [0.65, 0.039], [0.8, 0.0365], [0.93, 0.0352], [1.0, 0.032], [1.05, 0.03]]);
const LOW = 0.078;
/** Unter dem Mantel liegt die Hose an Hüfte und Gesäß enger an, sonst träte sie im Sitzen durch den Stoff */
const tucked = (y: number, back: number, out: number): number => -0.0055 * smooth(0.79, 0.86, y) * smooth(-0.25, 0.35, Math.max(back, out));
export function buildTrousers(paint: RGB): Net {
  const net = new Net("hose", paint);
  for (const outer of [-1, 1]) {
    const at = (u: number, v: number): Vector3 => {
      const y = mix(1.045, LOW, v ** 0.94), turn = u * Math.PI * 2, s = Math.sin(turn), c = Math.cos(turn), r = 1 / Math.hypot(s / wide(y), c / (c > 0 ? fore(y) : aft(y))), wild = noise3(s * 1.8 + outer * 4, y * 7, c * 1.8);
      // Vorn und hinten eine Bügelfalte, die im Knie nachgibt. Von der Kniekehle ein Zug nach vorn unten, über dem Schuh bricht das Bein
      // einmal vorn und legt sich hinten in eine flache Falte, jedes Bein anders.
      const press = (Math.exp(-((s / 0.13) ** 2)) - 0.12) * (c > 0 ? 0.0021 : 0.0016) * (1 - 0.55 * bump(y, 0.53, 0.07)) * smooth(0.09, 0.16, y), knee = 0.0026 * bump(y, 0.505 - 0.012 * outer * s, 0.032) * Math.max(0, -c) * Math.cos((y - 0.505) * 120 + s * 1.6), slant = y - 0.02 * outer * s;
      const long = 0.0019 * smooth(0.5, 0.4, y) * smooth(0.2, 0.3, y) * Math.cos(turn - 1.1 * outer + y * 9 * outer + wild), stack = 0.0046 * bump(slant, outer > 0 ? 0.152 : 0.146, 0.017) * (0.3 + 0.7 * Math.max(0, c)) - 0.0032 * bump(slant, outer > 0 ? 0.122 : 0.117, 0.013) * (0.35 + 0.65 * Math.max(0, c)) + 0.0026 * bump(slant, 0.205 + 0.008 * outer, 0.02) * Math.max(0, -c), hem = groove(y - LOW - 0.018) * 0.7;
      const out = r + press + knee + long + stack + hem + tucked(y, -c, outer * s) + 0.0009 * wild;
      return v3(outer * HIP + s * out, y - 0.0055 * c * smooth(0.14, 0.08, y), 0.0025 + c * out);
    };
    net.cloth(44, 64, at, { thick: 0.0018, closed: true, open: "u" });
  }
  return net;
}

/** Schnitte durch den Schuh vom Schaft zur Spitze: vorn oben (z, y), hinten unten (z, y), halbe Breite, wie flach die Sohle */
const CUTS: readonly (readonly [number, number, number, number, number, number])[] = [
  [0.032, 0.128, -0.034, 0.124, 0.0282, 0], [0.0335, 0.11, -0.036, 0.1, 0.0285, 0], [0.0385, 0.0945, -0.039, 0.07, 0.029, 0], [0.05, 0.0795, -0.0425, 0.037, 0.0286, 0.3], [0.063, 0.068, -0.036, 0.022, 0.0282, 0.75], [0.0755, 0.058, -0.011, 0.0185, 0.0288, 1],
  [0.0868, 0.0505, 0.018, 0.0132, 0.0308, 1], [0.0965, 0.0435, 0.045, 0.0082, 0.0328, 1], [0.1045, 0.0365, 0.071, 0.007, 0.0326, 1], [0.1098, 0.0288, 0.091, 0.007, 0.0284, 1], [0.1124, 0.0212, 0.1035, 0.0075, 0.0195, 1], [0.1118, 0.0118, 0.1108, 0.0096, 0.0004, 1],
];
const cut = [0, 1, 2, 3, 4, 5].map((k) => keyed(CUTS.map((c, i) => [i / (CUTS.length - 1), c[k]!] as const)));
/** Punkt auf dem Schuh: `t` 0 am Schaft, 1 an der Spitze; `turn` 0 oben, π an der Sohle */
function shoeAt(x: number, outer: number, t: number, turn: number): Vector3 {
  const [fz, fy, bz, by, w, flat] = cut.map((f) => f(t)) as [number, number, number, number, number, number], c = Math.cos(turn), s = Math.sin(turn), under = c < 0 ? flat : 0, sq = (a: number, p: number) => Math.sign(a) * Math.abs(a) ** p, high = (fy - by) / 2, long = (fz - bz) / 2, size = high * high + long * long;
  const p = v3(x + sq(s, 1 - 0.3 * under) * w * (1 + 0.035 * outer * s), (fy + by) / 2 + sq(c, 1 - 0.45 * under) * high, (fz + bz) / 2 + sq(c, 1 - 0.45 * under) * long);
  // Drei Gehfalten vor dem Rist, weiche Dellen im Schaft, sonst glatt
  const top = Math.max(0, c), walked = 0.0011 * bump(t, 0.585, 0.055) * top * Math.cos(t * 92 + s), shaft = 0.0011 * bump(t, 0.2, 0.09) * Math.cos(t * 60 + 1.2 * c + outer * 0.6);
  return p.addScaledVector(v3(s / w, (c * high) / size, (c * long) / size).normalize(), walked + shaft);
}
export function buildShoes(paint: { leather: RGB; sole: RGB }): { leather: Net; sole: Net } {
  const leather = new Net("schuh", paint.leather), sole = new Net("sohle", paint.sole);
  for (const outer of [-1, 1]) { leather.grid(34, 56, (u, v) => shoeAt(outer * HIP, outer, v, u * Math.PI * 2), { closed: true, wear: (_, v) => 0.35 * smooth(0.82, 1, v) }); soleOf(sole, outer * HIP, outer); }
  return { leather, sole };
}
/** Rahmen und Sohle, darunter der Absatz. Ferse und Ballen stehen auf dem Boden wie bisher. */
function soleOf(net: Net, x: number, outer: number): void {
  const half = keyed([[-0.0445, 0.005], [-0.0405, 0.0172], [-0.028, 0.0262], [-0.004, 0.0255], [0.022, 0.0255], [0.048, 0.0312], [0.071, 0.0336], [0.089, 0.0312], [0.101, 0.0252], [0.1095, 0.0168], [0.1146, 0.0062]]), top = keyed([[-0.0445, 0.0245], [-0.016, 0.0215], [0.018, 0.014], [0.048, 0.0092], [0.088, 0.0084], [0.1146, 0.0108]]), low = keyed([[-0.0445, 0.0188], [-0.016, 0.016], [0.018, 0.0085], [0.044, 0.002], [0.084, 0.0012], [0.1146, 0.0052]]);
  const loop = (z0: number, z1: number, grow: number, y: (z: number) => number) => (u: number) => { const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), z = (z0 + z1) / 2 + (c * (z1 - z0)) / 2, edge = half(clamp(z, z0, z1)) * (1 + 0.035 * outer * Math.sign(s)); return v3(x + Math.sign(s) * (edge + grow) * Math.min(1, Math.abs(s) * 2.4) ** 0.7, y(z), z + c * grow); };
  const ringed = (z0: number, z1: number, rings: readonly (readonly [number, (z: number) => number])[]) => net.grid(44, rings.length - 1, (u, v) => { const [grow, y] = rings[Math.round(v * (rings.length - 1))]!; return loop(z0, z1, grow, y)(u); }, { closed: true, wear: (_, v) => 0.5 * smooth(0.6, 0.3, v) });
  ringed(-0.0445, 0.1146, [[-0.026, top], [-0.0006, top], [0.0006, (z) => top(z) - 0.0009], [0.0006, (z) => low(z) + 0.0009], [-0.0003, low], [-0.008, low], [-0.032, low]]);
  const heel = (z: number) => low(z) + 0.0006;
  ringed(-0.0442, 0.0095, [[0.0002, heel], [-0.0004, (z) => heel(z) - 0.004], [-0.0005, () => 0.0062], [-0.0002, () => 0.0024], [-0.0009, () => 0.0011], [-0.018, () => 0.0011]]);
}
