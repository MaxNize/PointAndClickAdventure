// Reginas Beine: gestrickte Strümpfe mit Knie, Wade und Knöchel und hohe Knopfstiefel mit Absatz, Kappennaht, Gehfalten und
// einer geschweiften Knopfleiste außen. Der Strumpf ist über dem Schaft umgeschlagen, statt des losen Rings.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { clamp, fold, keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";

const HIP = 0.058, bump = (y: number, at: number, w: number) => Math.exp(-(((y - at) / w) ** 2));
const round = keyed([[0.27, 0.0292], [0.3, 0.0302], [0.345, 0.0338], [0.395, 0.0368], [0.44, 0.0356], [0.48, 0.0338], [0.516, 0.0346], [0.555, 0.0352], [0.62, 0.0392], [0.7, 0.044], [0.8, 0.0478], [0.92, 0.049]]);
/** Bein in der Höhe `y`, `turn` von vorn, `inner` 1 zur Körpermitte hin */
function legRadius(y: number, turn: number, outer: number): number {
  const front = Math.cos(turn), side = Math.sin(turn) * outer, back = Math.max(0, -front);
  return round(y) + 0.0072 * bump(y, 0.402, 0.052) * back ** 1.5 - 0.0022 * bump(y, 0.39, 0.09) * Math.max(0, front) + 0.0024 * bump(y, 0.375, 0.04) * Math.max(0, -side) + 0.0022 * bump(y, 0.42, 0.05) * Math.max(0, side)
    + 0.0042 * bump(y, 0.521, 0.021) * Math.max(0, front) ** 2.5 - 0.0024 * bump(y, 0.49, 0.013) * Math.max(0, front) ** 2 - 0.0042 * bump(y, 0.507, 0.026) * back ** 2 - 0.0014 * bump(y, 0.522, 0.02) * Math.abs(side) ** 2 + 0.0035 * bump(y, 0.67, 0.07) * Math.max(0, front);
}
const centre = (x: number, y: number, outer: number) => v3(x + outer * 0.0022 * bump(y, 0.4, 0.08), y, 0.002 - 0.0035 * bump(y, 0.36, 0.09) + 0.004 * smooth(0.55, 0.75, y));

export function buildStockings(paint: { knit: RGB; cuff: RGB }): Net[] {
  const knit = new Net("strumpf", paint.knit), cuff = new Net("bund", paint.cuff);
  for (const outer of [-1, 1]) {
    const x = outer * HIP;
    knit.grid(32, 58, (u, v) => {
      const y = mix(0.915, 0.285, v), turn = u * Math.PI * 2, slack = 0.0011 * bump(y, 0.345, 0.018) * fold(y * 190 + 2 * Math.sin(turn + outer)) + 0.0009 * bump(y, 0.5, 0.02) * Math.max(0, -Math.cos(turn)) * fold(y * 260 + Math.sin(turn * 2));
      const r = legRadius(y, turn, outer) + slack;
      return centre(x, y, outer).add(v3(Math.sin(turn) * r, 0, Math.cos(turn) * r));
    }, { closed: true });
    // Umgeschlagener Bund: gerippt, oben weich gerollt, unten im Schaft
    const lip = keyed([[0, 0.0014], [0.14, 0.0058], [0.32, 0.0066], [0.75, 0.0072], [1, 0.0062]]), high = keyed([[0, 0.3335], [0.14, 0.3355], [0.32, 0.3315], [1, 0.3005]]);
    cuff.grid(96, 7, (u, v) => { const turn = u * Math.PI * 2, y = high(v) + 0.0022 * Math.sin(turn * 2 + outer) + 0.0014 * noise3(u * 9, outer, 1), rib = 0.0011 * Math.cos(turn * 32) * smooth(0, 0.2, v), r = legRadius(y, turn, outer) + lip(v) + rib; return centre(x, y, outer).add(v3(Math.sin(turn) * r, 0, Math.cos(turn) * r)); }, { closed: true });
  }
  return [knit, cuff];
}

/** Schnitte durch Schaft und Fuß, von oben nach unten und dann zur Spitze: vorn oben (z, y), hinten unten (z, y), halbe Breite, wie flach die Sohle */
const CUTS: readonly (readonly [number, number, number, number, number, number])[] = [
  [0.0405, 0.31, -0.0445, 0.304, 0.0395, 0], [0.0392, 0.275, -0.0482, 0.27, 0.0392, 0], [0.0362, 0.225, -0.0455, 0.222, 0.037, 0], [0.0322, 0.175, -0.0385, 0.172, 0.0325, 0], [0.0304, 0.13, -0.0332, 0.125, 0.0288, 0],
  [0.0335, 0.1, -0.034, 0.088, 0.0284, 0], [0.0435, 0.0825, -0.0405, 0.055, 0.0286, 0.05], [0.0565, 0.0685, -0.0458, 0.0265, 0.0272, 0.35], [0.0675, 0.0585, -0.034, 0.0195, 0.0258, 0.8], [0.0775, 0.0505, -0.009, 0.0172, 0.0256, 1], [0.0865, 0.0435, 0.0195, 0.0118, 0.0282, 1], [0.0945, 0.0355, 0.047, 0.0072, 0.0302, 1], [0.101, 0.027, 0.0725, 0.0062, 0.0288, 1], [0.1052, 0.0185, 0.0915, 0.0068, 0.0232, 1], [0.1068, 0.0128, 0.1015, 0.008, 0.0125, 1], [0.1068, 0.0105, 0.105, 0.009, 0.002, 1],
];
const cut = [0, 1, 2, 3, 4, 5].map((k) => keyed(CUTS.map((c, i) => [i / (CUTS.length - 1), c[k]!] as const)));
/** Punkt auf dem Stiefel: `t` 0 am Schaftrand, 1 an der Spitze; `turn` 0 vorn oben, π hinten unten */
function bootAt(x: number, outer: number, t: number, turn: number, lift = 0): Vector3 {
  const [fz, fy, bz, by, w, flat] = cut.map((f) => f(t)) as [number, number, number, number, number, number], c = Math.cos(turn), s = Math.sin(turn), under = c < 0 ? flat : 0, sq = (a: number, p: number) => Math.sign(a) * Math.abs(a) ** p;
  const along = sq(c, 1 - 0.45 * under), across = sq(s, 1 - 0.3 * under), my = (fy + by) / 2, mz = (fz + bz) / 2, p = v3(x + across * w * (1 + 0.02 * outer * s), my + (along * (fy - by)) / 2, mz + (along * (fz - bz)) / 2);
  // Gehfalten über dem Knöchel, weiche Dellen im Schaft, Kappennaht
  const top = Math.max(0, c), crease = 0.0019 * Math.exp(-(((t - 0.335) / 0.085) ** 2)) * fold(t * 62 + 0.9 * Math.cos(turn) + outer * 0.4) * (0.45 + 0.55 * Math.abs(c)), vamp = 0.0013 * bump(t, 0.665, 0.045) * top * fold(t * 70 + s * 1.2), dent = 0.0013 * noise3(s * 2.2 + outer * 5, t * 13, c * 2.2) * smooth(0.02, 0.1, t) * smooth(0.62, 0.4, t);
  const seam = under ? 0 : -0.0009 * Math.exp(-(((t - 0.795 + 0.018 * s * s) / 0.0035) ** 2)) + 0.0006 * smooth(0.79, 0.81, t + 0.018 * s * s) * smooth(1, 0.9, t);
  const n = v3(s / w, c * (fy - by) / 2 / ((Math.hypot(fy - by, fz - bz) / 2) ** 2), c * (fz - bz) / 2 / ((Math.hypot(fy - by, fz - bz) / 2) ** 2)).normalize();
  return p.addScaledVector(n, crease + vamp + dent + seam + lift + 0.0016 * Math.exp(-t / 0.012));
}

export function buildBoots(paint: { leather: RGB; sole: RGB; button: RGB }): Net[] {
  const leather = new Net("stiefel", paint.leather), sole = new Net("sohle", paint.sole), buttons = new Net("knoepfe", paint.button);
  for (const outer of [-1, 1]) {
    const x = outer * HIP, at = (turn: number, t: number, lift = 0) => bootAt(x, outer, t, turn, lift);
    leather.grid(36, 78, (u, v) => at(u * Math.PI * 2, v), { closed: true, wear: (_, v) => 0.35 * smooth(0.8, 1, v) + 0.8 * smooth(0.02, 0, v) });
    // Innenseite des Schafts und Schlaufe hinten
    leather.grid(36, 3, (u, v) => at(u * Math.PI * 2, v * 0.07).lerp(v3(x, 0.3, -0.002), 0.055), { closed: true, flip: true });
    // Knopfleiste außen: Bogenkante, darauf acht Knöpfe
    const COUNT = 8, first = 0.018, last = 0.4, edge = (v: number) => 0.78 - 0.16 * Math.abs(Math.sin(v * COUNT * Math.PI)) ** 0.7 - 0.12 * v, dir = (a: number) => (outer > 0 ? a : -a);
    leather.cloth(5, 64, (u, v) => { const w = outer > 0 ? u : 1 - u, a = mix(edge(v), 1.62, w), t = mix(first - 0.016, last + 0.015, v); return at(dir(a), t, 0.0017 * smooth(1, 0.75, w) + 0.0002); }, { thick: 0.0014, open: "s" });
    for (let k = 0; k < COUNT; k++) { const t = mix(first - 0.016, last + 0.015, (k + 0.5) / COUNT), a = edge((k + 0.5) / COUNT) + 0.17, p = at(dir(a), t, 0.0018), n = at(dir(a), t, 0.01).sub(at(dir(a), t)).normalize(); button(buttons, p, n, 0.0036, 0.0021); }
    soleOf(sole, x);
  }
  return [leather, sole, buttons];
}

/** Knopf mit Rand, Kuppe und Steg */
export function button(net: Net, at: Vector3, n: Vector3, r: number, high: number): void {
  const x = v3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x), shape = keyed([[0, 1], [0.16, 1], [0.3, 0.93], [0.42, 0.8], [0.55, 0.72], [1, 0]]), rise = keyed([[0, 0], [0.16, 0.55], [0.3, 0.72], [0.42, 0.6], [0.55, 0.68], [1, 1]]);
  net.grid(12, 6, (u, v) => { const a = u * Math.PI * 2, k = shape(v) * r; return at.clone().addScaledVector(x, Math.cos(a) * k).addScaledVector(y, Math.sin(a) * k).addScaledVector(n, rise(v) * high); }, { closed: true, wear: (_, v) => 0.5 * smooth(0.5, 0.2, Math.abs(v - 0.3)) });
}

/** Sohle mit Rahmen und kleinem, geschweiftem Absatz. Ferse und Ballen stehen auf dem Boden wie bisher. */
function soleOf(net: Net, x: number): void {
  const half = keyed([[-0.047, 0.004], [-0.043, 0.0165], [-0.03, 0.0245], [-0.008, 0.0225], [0.018, 0.0225], [0.045, 0.0285], [0.066, 0.0305], [0.085, 0.0265], [0.1, 0.0165], [0.1085, 0.004]]), top = keyed([[-0.047, 0.0245], [-0.03, 0.0215], [-0.008, 0.0185], [0.02, 0.0125], [0.046, 0.0085], [0.075, 0.0078], [0.1085, 0.0105]]), low = keyed([[-0.047, 0.0195], [-0.03, 0.0175], [-0.008, 0.0145], [0.02, 0.0068], [0.043, 0.0012], [0.078, 0.0012], [0.1085, 0.0052]]);
  const loop = (z0: number, z1: number, grow: number, y: (z: number) => number) => (u: number) => { const a = u * Math.PI * 2, c = Math.cos(a), z = (z0 + z1) / 2 + (c * (z1 - z0)) / 2, edge = half(clamp(z, z0, z1)); return v3(x + Math.sign(Math.sin(a)) * (edge + grow) * Math.min(1, Math.abs(Math.sin(a)) * 2.4) ** 0.8, y(z), z + c * grow); };
  const plate = (z0: number, z1: number, rings: readonly (readonly [number, (z: number) => number])[]) => net.grid(44, rings.length - 1, (u, v) => { const [grow, y] = rings[Math.round(v * (rings.length - 1))]!; return loop(z0, z1, grow, y)(u); }, { closed: true, wear: (_, v) => 0.6 * smooth(0.6, 0.3, v) });
  plate(-0.047, 0.1085, [[-0.03, top], [0.0006, top], [0.0019, (z) => top(z) - 0.0008], [0.0019, (z) => low(z) + 0.0008], [0.001, low], [-0.008, low], [-0.03, low]]);
  const heel = (z: number) => low(z) + 0.0006;
  plate(-0.0465, -0.009, [[-0.0005, heel], [-0.0022, (z) => heel(z) - 0.005], [-0.0032, () => 0.0062], [-0.0026, () => 0.0022], [-0.003, () => 0.0011], [-0.02, () => 0.0011]]);
}
