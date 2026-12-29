// Dominaes Beine: die schmale Hose der Lieferung mit Falten an Schritt, Knie und Knöchel, wo sie sich auf den Stiefeln staucht, und
// halbhohe Schnürstiefel, die er nie ganz zubindet.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { carve, split } from "../kit/figur/relief.ts";
import { fold, keyed, mix, smooth, v3, type Relief, type RGB } from "../kit/figur/shape.ts";
import type { SourcePart } from "../kit/import/read.ts";

const HIP = 0.056, TAU = Math.PI * 2, bell = (x: number, at: number, w: number) => Math.exp(-(((x - at) / w) ** 2));
const creases: Relief = (p) => {
  const s = p.x < 0 ? -1 : 1, turn = Math.atan2((p.x - s * HIP) * s, p.z), rear = 0.5 - 0.5 * Math.cos(turn), wild = noise3(p.x * 26, p.y * 17, p.z * 26 + 3 * s), leg = smooth(0.93, 0.86, p.y);
  const knee = 0.0056 * bell(p.y, 0.5, 0.05) * fold(p.y * 128 + 0.7 * Math.sin(turn) + wild * 1.4) * (0.35 + 0.65 * rear), cup = 0.0035 * bell(p.y, 0.515, 0.026) * (1 - rear) ** 2, stack = 0.0075 * smooth(0.31, 0.17, p.y) * fold(p.y * 138 + 0.9 * Math.sin(turn + s) + wild * 1.5) + 0.005 * smooth(0.3, 0.13, p.y) + 0.0062 * smooth(0.16, 0.125, p.y);
  const pull = 0.0042 * smooth(0.36, 0.45, p.y) * smooth(0.93, 0.7, p.y) * fold(turn * 1.5 + p.y * 24 * s + wild * 1.6), crotch = 0.0027 * bell(p.y, 0.885, 0.042) * fold(Math.hypot(p.x * 0.9, p.y - 0.915) * 260 + wild) * smooth(0.01, 0.05, Math.abs(p.z)), seam = -0.001 * bell(turn, 1.55, 0.05) * leg;
  return knee + cup + stack + pull + crotch + seam + 0.0022 * leg + 0.0012 * wild;
};
/** Hose der Lieferung, unten etwas länger, damit sie auf dem Stiefel aufsitzt statt darüber zu enden */
export function trousers(part: SourcePart): SourcePart {
  const position = part.position.slice();
  for (let i = 1; i < position.length; i += 3) { const y = position[i]!; if (y < 0.3) position[i] = 0.3 - (0.3 - y) * 1.14; }
  return carve(split({ ...part, position }, { times: 2, round: true }) as never, creases) as SourcePart;
}

/** Schnitte durch Stiefel und Fuß: vorn oben (z, y), hinten unten (z, y), halbe Breite, wie flach die Unterseite */
const CUTS = [[0.0355, 0.125, -0.038, 0.12, 0.034, 0], [0.0345, 0.112, -0.0385, 0.106, 0.0325, 0], [0.0345, 0.088, -0.0405, 0.074, 0.0315, 0], [0.0415, 0.0735, -0.0445, 0.036, 0.031, 0.2], [0.054, 0.0635, -0.0445, 0.0145, 0.0305, 0.8], [0.0665, 0.0545, -0.022, 0.0125, 0.0315, 1], [0.079, 0.0495, 0.012, 0.0125, 0.0335, 1], [0.0925, 0.0475, 0.045, 0.0125, 0.035, 1], [0.104, 0.0425, 0.072, 0.0125, 0.0335, 1], [0.1125, 0.032, 0.094, 0.0125, 0.0265, 1], [0.1145, 0.02, 0.108, 0.0125, 0.012, 1]] as const;
const cut = [0, 1, 2, 3, 4, 5].map((k) => keyed(CUTS.map((c, i) => [i / (CUTS.length - 1), c[k]!] as const)));
/** Punkt auf dem Stiefel: `t` 0 am Schaftrand, 1 an der Spitze; `turn` 0 vorn oben, π hinten unten */
function bootAt(s: number, t: number, turn: number, lift = 0): Vector3 {
  const [fz, fy, bz, by, w, flat] = cut.map((f) => f(t)) as [number, number, number, number, number, number], c = Math.cos(turn), q = Math.sin(turn), under = c < 0 ? flat : 0, sq = (a: number, p: number) => Math.sign(a) * Math.abs(a) ** p;
  const p = v3(s * HIP + s * 0.003 * smooth(0.5, 0.9, t) + sq(q, 1 - 0.4 * under) * w, (fy + by) / 2 + (sq(c, 1 - 0.5 * under) * (fy - by)) / 2, (fz + bz) / 2 + (sq(c, 1 - 0.5 * under) * (fz - bz)) / 2), n = v3(q, c * 0.9, c * 0.5 + 0.2).normalize(), top = Math.max(0, c);
  const crease = 0.0019 * bell(t, 0.29, 0.1) * fold(t * 58 + 0.9 * q + s) + 0.0013 * bell(t, 0.62, 0.05) * top * fold(t * 66 + q), dent = 0.0014 * noise3(q * 2 + s * 4, t * 11, c * 2), cap = under ? 0 : -0.0011 * bell(t, 0.735 - 0.03 * q * q, 0.006) + 0.0014 * smooth(0.735, 0.76, t + 0.03 * q * q) * smooth(1, 0.9, t);
  return p.addScaledVector(n, crease + dent + cap + lift + 0.0022 * Math.exp(-t / 0.014));
}
export function buildBoots(paint: { leather: RGB; sole: RGB; lace: RGB }): Net[] {
  const leather = new Net("schuh", paint.leather), sole = new Net("sohle", paint.sole), lace = new Net("senkel", paint.lace);
  for (const s of [-1, 1]) {
    leather.grid(36, 62, (u, v) => bootAt(s, v, u * TAU + Math.PI), { closed: true, wear: (_, v) => 0.45 * smooth(0.72, 1, v) + 0.7 * smooth(0.025, 0, v) });
    leather.grid(36, 3, (u, v) => bootAt(s, v * 0.09, u * TAU + Math.PI).lerp(v3(s * HIP, 0.12, -0.002), 0.06), { closed: true, flip: true });
    // Die Laschen liegen auf dem Spann, dazwischen kreuzt der Senkel
    for (const e of [-1, 1]) leather.cloth(5, 26, (u, v) => { const k = e > 0 ? u : 1 - u; return bootAt(s, mix(0.03, 0.56, v), e * mix(0.3 + 0.12 * v, 1.15, k), 0.0021 * smooth(1, 0.7, k)); }, { thick: 0.0018, open: "su" });
    const rung = (k: number) => mix(0.17, 0.53, k / 5);
    for (let k = 0; k < 5; k++) for (const e of [-1, 1]) lace.tube(8, 5, (t) => bootAt(s, mix(rung(k), rung(k + 1), t), e * mix(-0.44, 0.44, t), 0.0042 + 0.0016 * Math.sin(t * Math.PI) * (e > 0 ? 1.7 : 0.9)), () => 0.00125, { length: 0.03 });
    // Schlaufen: links gebunden, rechts hängen die Enden lose
    const knot = bootAt(s, 0.175, 0, 0.0065);
    for (const e of [-1, 1]) lace.tube(16, 5, (t) => { const a = t * Math.PI, far = s > 0 ? Math.sin(a) : t; return knot.clone().add(s > 0 ? v3(e * 0.021 * far, -0.012 * t * far - 0.004 * Math.sin(a * 2), 0.007 * Math.sin(a)) : v3(e * (0.012 * Math.sin(a * 0.8) + 0.008 * t), -0.055 * t ** 1.3 * (e > 0 ? 1 : 0.7), 0.012 * Math.sin(a * 0.7) + 0.012 * t)); }, (t) => 0.0012 * (s > 0 || t < 0.9 ? 1 : 1.35), { length: 0.05 });
    soleOf(sole, s);
  }
  return [leather, sole, lace];
}
/** Ferse und Spitze sind hochgezogen: Beim Abrollen steht der Fuß, statt zu rutschen */
const roll = (z: number) => 0.007 * smooth(-0.019, -0.037, z) + 0.006 * smooth(0.097, 0.111, z);
/** Kräftige Sohle mit Rand, hinten ein flacher Absatz */
function soleOf(net: Net, s: number): void {
  const w = keyed([[0, 0.0], [0.03, 0.0145], [0.12, 0.0285], [0.3, 0.031], [0.45, 0.0305], [0.7, 0.0365], [0.86, 0.0345], [0.96, 0.021], [1, 0]]), long = 0.1535, start = -0.0405;
  const rim = (turn: number, grow: number) => { const k = 0.5 - 0.5 * Math.cos(turn), z = start + long * k; return v3(s * (HIP + 0.003 * smooth(0.5, 0.9, k)) + Math.sign(Math.sin(turn)) * w(k) * grow, 0, mix(0.03, z, grow)); }, step = keyed([[0, 0.0165], [0.25, 0.0165], [0.42, 0.0125], [0.8, 0.0045], [0.9, 0.001], [1, 0]]), out = keyed([[0, 0.93], [0.25, 0.985], [0.42, 1.01], [0.8, 1.01], [0.9, 0.985], [1, 0.95]]);
  net.grid(52, 7, (u, v) => { const p = rim(Math.PI - u * TAU, out(v)); p.y = step(v) + roll(p.z) * (1 - smooth(0.42, 0, v)); return p; }, { closed: true });
  net.grid(52, 4, (u, v) => { const p = rim(Math.PI - u * TAU, 0.95 * (1 - v)), k = (p.z - start) / long; p.y = 0.0012 * bell(k, 0.4, 0.09) * smooth(0, 0.3, v) + roll(p.z); return p; }, { closed: true });
}
