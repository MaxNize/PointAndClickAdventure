// Hose mit Bügelfalte und Stoß über dem Schuh, dazu schlichte Schnürschuhe: gerade Kappe, Schnürung über drei Riegel, Rahmen und Absatz.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { clamp, keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { groove } from "./cut.ts";

const HIP = 0.0679, bump = (y: number, at: number, w: number) => Math.exp(-(((y - at) / w) ** 2));
const fore = keyed([[0.1, 0.0455], [0.135, 0.0425], [0.17, 0.0405], [0.3, 0.0395], [0.45, 0.0415], [0.59, 0.0485], [0.7, 0.0475], [0.85, 0.0485], [1, 0.05], [1.12, 0.052]]), aft = keyed([[0.1, 0.0475], [0.135, 0.0455], [0.17, 0.044], [0.3, 0.0465], [0.45, 0.0485], [0.59, 0.0475], [0.7, 0.0475], [0.85, 0.0535], [1, 0.0585], [1.12, 0.063]]), wide = keyed([[0.1, 0.0405], [0.135, 0.0385], [0.17, 0.0375], [0.3, 0.039], [0.45, 0.0415], [0.59, 0.0445], [0.7, 0.0465], [0.85, 0.05], [1, 0.047], [1.05, 0.0405], [1.12, 0.035]]);
export function buildTrousers(paint: RGB): Net {
  const net = new Net("hose", paint);
  for (const outer of [-1, 1]) net.cloth(34, 58, (u, v) => {
    const y = mix(1.1, 0.098, v ** 0.94), turn = u * Math.PI * 2, s = Math.sin(turn), c = Math.cos(turn), z = c > 0 ? fore(y) : aft(y), r = 1 / Math.hypot(s / wide(y), c / z);
    // Bügelfalte vorn und hinten, Zug am Knie, zwei Stauchfalten über dem Schuh
    const crease = 0.0032 * (Math.exp(-((s / 0.13) ** 2)) - 0.18) * smooth(1.05, 0.85, y), knee = 0.0022 * bump(y, 0.56, 0.055) * Math.max(0, -c) * Math.cos((y - 0.56) * 150 + s * 1.5), stack = 0.003 * bump(y, 0.158, 0.034) * Math.cos((y - 0.158) * 165 + 0.9 * s * outer + 0.5 * c), wild = 0.0011 * noise3(s * 2 + outer * 4, y * 9, c * 2);
    const out = r + crease + knee + stack + wild + groove(y - 0.122) * 0.5 * smooth(0.14, 0.13, y);
    return v3(outer * HIP + s * out, y - 0.007 * c * smooth(0.16, 0.1, y), 0.0025 + c * out);
  }, { thick: 0.0018, closed: true, open: "u" });
  return net;
}

/** Schnitte durch den Schuh vom Knöchel zur Spitze: vorn oben (z, y), hinten unten (z, y), halbe Breite, wie flach die Sohle */
const CUTS: readonly (readonly [number, number, number, number, number, number])[] = [
  [0.0345, 0.122, -0.0385, 0.117, 0.0308, 0], [0.038, 0.1075, -0.0408, 0.091, 0.0315, 0], [0.047, 0.0945, -0.0455, 0.062, 0.0325, 0.05], [0.0615, 0.08, -0.0505, 0.031, 0.0318, 0.35], [0.0765, 0.0675, -0.038, 0.0235, 0.0312, 0.8], [0.09, 0.0565, -0.01, 0.0205, 0.0318, 1],
  [0.1025, 0.0475, 0.022, 0.0145, 0.0345, 1], [0.113, 0.0392, 0.055, 0.0092, 0.0368, 1], [0.1215, 0.0308, 0.085, 0.008, 0.0355, 1], [0.1268, 0.0218, 0.108, 0.0084, 0.029, 1], [0.129, 0.0155, 0.1205, 0.0096, 0.0165, 1], [0.1293, 0.0122, 0.1268, 0.0106, 0.003, 1],
];
const cut = [0, 1, 2, 3, 4, 5].map((k) => keyed(CUTS.map((c, i) => [i / (CUTS.length - 1), c[k]!] as const)));
/** Punkt auf dem Schuh: `t` 0 am Knöchel, 1 an der Spitze; `turn` 0 oben, π an der Sohle */
function shoeAt(x: number, outer: number, t: number, turn: number, lift = 0): Vector3 {
  const [fz, fy, bz, by, w, flat] = cut.map((f) => f(t)) as [number, number, number, number, number, number], c = Math.cos(turn), s = Math.sin(turn), under = c < 0 ? flat : 0, sq = (a: number, p: number) => Math.sign(a) * Math.abs(a) ** p, high = (fy - by) / 2, long = (fz - bz) / 2;
  const across = sq(s, 1 - 0.3 * under), along = sq(c, 1 - 0.45 * under), p = v3(x + across * w * (1 + 0.03 * outer * s), (fy + by) / 2 + along * high, (fz + bz) / 2 + along * long), size = high * high + long * long;
  const top = Math.max(0, c), walked = 0.0011 * bump(t, 0.6, 0.05) * top * Math.cos(t * 95 + s), cap = under ? 0 : groove((t - 0.735) * 0.19) + 0.0005 * smooth(0.735, 0.75, t), tongue = under ? 0 : groove((Math.abs(s) - 0.46) * 0.034) * smooth(0.52, 0.44, t) + 0.0011 * smooth(0.4, 0.5, Math.abs(s)) * smooth(0.52, 0.44, t);
  return p.addScaledVector(v3(s / w, (c * high) / size, (c * long) / size).normalize(), walked + cap + tongue + lift);
}
export function buildShoes(paint: { leather: RGB; sole: RGB }): { leather: Net; sole: Net } {
  const leather = new Net("schuh", paint.leather), sole = new Net("sohle", paint.sole);
  for (const outer of [-1, 1]) {
    const x = outer * HIP;
    leather.grid(36, 64, (u, v) => shoeAt(x, outer, v, u * Math.PI * 2), { closed: true, wear: (_, v) => 0.4 * smooth(0.8, 1, v) });
    // Drei Schnürriegel und ein kleiner Knoten
    for (const t of [0.24, 0.325, 0.41]) leather.tube(10, 5, (k) => shoeAt(x, outer, t + 0.012 * Math.sin(k * Math.PI), mix(-0.52, 0.52, k), 0.0024), () => 0.0013, { length: 0.034, up: v3(0, 0, 1) });
    for (const way of [-1, 1]) leather.tube(12, 5, (k) => { const a = k * Math.PI; return shoeAt(x, outer, 0.215 - 0.03 * Math.sin(a) + 0.055 * k * (1 - k), way * (0.06 + 0.4 * Math.sin(a) * (0.5 + k * 0.5)), 0.0034 + 0.0016 * Math.sin(a)); }, () => 0.0012, { length: 0.03, up: v3(0, 0, 1) });
    soleOf(sole, x, outer);
  }
  return { leather, sole };
}
/** Rahmen und Sohle, darunter der Absatz. Ferse und Ballen stehen auf dem Boden wie bisher. */
function soleOf(net: Net, x: number, outer: number): void {
  const half = keyed([[-0.0525, 0.005], [-0.048, 0.019], [-0.033, 0.0292], [-0.005, 0.0282], [0.025, 0.0282], [0.055, 0.0345], [0.08, 0.0368], [0.1, 0.0332], [0.119, 0.0215], [0.1305, 0.005]]), top = keyed([[-0.0525, 0.0265], [-0.02, 0.0235], [0.02, 0.0155], [0.055, 0.0098], [0.1, 0.0088], [0.1305, 0.0112]]), low = keyed([[-0.0525, 0.0205], [-0.02, 0.0175], [0.02, 0.0095], [0.05, 0.002], [0.095, 0.0012], [0.1305, 0.0052]]);
  const loop = (z0: number, z1: number, grow: number, y: (z: number) => number) => (u: number) => { const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), z = (z0 + z1) / 2 + (c * (z1 - z0)) / 2, edge = half(clamp(z, z0, z1)) * (1 + 0.03 * outer * Math.sign(s)); return v3(x + Math.sign(s) * (edge + grow) * Math.min(1, Math.abs(s) * 2.4) ** 0.8, y(z), z + c * grow); };
  const ringed = (z0: number, z1: number, rings: readonly (readonly [number, (z: number) => number])[]) => net.grid(44, rings.length - 1, (u, v) => { const [grow, y] = rings[Math.round(v * (rings.length - 1))]!; return loop(z0, z1, grow, y)(u); }, { closed: true, wear: (_, v) => 0.5 * smooth(0.6, 0.3, v) });
  ringed(-0.0525, 0.1305, [[-0.03, top], [0.0006, top], [0.002, (z) => top(z) - 0.0009], [0.002, (z) => low(z) + 0.0009], [0.001, low], [-0.008, low], [-0.036, low]]);
  const heel = (z: number) => low(z) + 0.0006;
  ringed(-0.0522, 0.0105, [[0.0012, heel], [0.0008, (z) => heel(z) - 0.004], [0.0008, () => 0.0062], [0.001, () => 0.0024], [0.0002, () => 0.0011], [-0.02, () => 0.0011]]);
}
