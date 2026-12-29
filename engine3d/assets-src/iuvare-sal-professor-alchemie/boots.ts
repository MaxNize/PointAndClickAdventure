// Iuvares Stiefel: weich gelaufenes Leder mit Gummizug an der Seite, Rahmen und Absatz. Am Knöchel und über dem Ballen haben sich
// Gehfalten eingegraben.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, ridge, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { bell, TAU, within } from "./cloth.ts";

const HIP = 0.0654;
/** Schnitte durch Schaft und Fuß: vorn oben (z, y), hinten unten (z, y), halbe Breite, wie flach die Unterseite */
const CUTS = [[0.0325, 0.152, -0.0365, 0.153, 0.0335, 0], [0.0315, 0.126, -0.0372, 0.124, 0.0335, 0], [0.0322, 0.106, -0.0382, 0.096, 0.0325, 0], [0.0375, 0.0885, -0.0415, 0.06, 0.0325, 0.1], [0.049, 0.076, -0.0455, 0.021, 0.0335, 0.7], [0.0635, 0.0665, -0.024, 0.0125, 0.0338, 1], [0.078, 0.0585, 0.014, 0.0122, 0.0356, 1], [0.0915, 0.0518, 0.05, 0.0122, 0.0374, 1], [0.1045, 0.0455, 0.078, 0.0122, 0.0362, 1], [0.115, 0.0363, 0.1, 0.0122, 0.0312, 1], [0.1225, 0.0145, 0.1214, 0.0126, 0.015, 1]] as const;
const cut = [0, 1, 2, 3, 4, 5].map((k) => keyed(CUTS.map((c, i) => [i / (CUTS.length - 1), c[k]!] as const)));
/** Die Kappe ist rund: Ab hier folgt der Umriss einer Ellipse */
const CAP = 0.8;
function section(t: number): readonly [number, number, number, number, number, number] {
  const [fz, fy, bz, by, w, flat] = cut.map((f) => f(t)) as [number, number, number, number, number, number];
  if (t <= CAP) return [fz, fy, bz, by, w, flat];
  const k = (t - CAP) / (1 - CAP), a = mix(Math.asin(0.52), Math.PI / 2, k);
  return [0.085 + 0.0375 * Math.sin(a), 0.0145 + 0.0363 * Math.cos(a), bz, by, mix(0.0145, 0.0362, Math.sqrt(1 - k * k)), flat];
}
const sq = (a: number, p: number) => Math.sign(a) * Math.abs(a) ** p;
/** Die Spitze dreht sich leicht nach außen */
const lean = (s: number, z: number) => s * (HIP + 0.0032 * smooth(0.01, 0.1, z));
/** Punkt auf dem Stiefel: `t` 0 am Schaftrand, 1 an der Spitze; `turn` 0 vorn oben, π hinten unten */
function bootAt(s: number, t: number, turn: number, lift = 0): Vector3 {
  const [fz, fy, bz, by, w, flat] = section(t), c = Math.cos(turn), q = Math.sin(turn), under = c < 0 ? flat : 0, z = (fz + bz) / 2 + (sq(c, 1 - 0.62 * under) * (fz - bz)) / 2 - 0.022 * Math.abs(q) ** 2.4 * smooth(0.84, 1, t);
  const p = v3(lean(s, z) + sq(q, 1 - 0.55 * under) * w, (fy + by) / 2 + (sq(c, 1 - 0.62 * under) * (fy - by)) / 2, z), n = v3(q, c * 0.9, c * 0.5 + 0.2 * t).normalize(), wild = noise3(q * 2 + s * 4, t * 9, c * 2), upper = smooth(-0.2, 0.5, c);
  // Knöchel: drei tiefe, ungleiche Falten. Ballen: der Knick, an dem der Stiefel beim Gehen bricht
  const ankle = 0.0042 * ridge((t - 0.3 - 0.03 * q * s - 0.008 * wild) * 0.17, 0.0045) + 0.0034 * ridge((t - 0.385 + 0.035 * q * s) * 0.17, 0.0042) + 0.0026 * ridge((t - 0.215 + 0.025 * c) * 0.17, 0.0045), ball = (0.0021 * bell(t, 0.66, 0.017) - 0.0026 * bell(t, 0.69, 0.012) + 0.0017 * bell(t, 0.722, 0.014) - 0.002 * bell(t, 0.75, 0.011)) * upper * (1 + 0.35 * Math.sin(q * 3 + s));
  // Gummizug: seitlich eingelassen, nach unten schmaler, ringsum eine Kante im Leder
  const half = mix(0.52, 0.2, smooth(0.05, 0.4, t)), off = (Math.abs(Math.abs(turn > Math.PI ? turn - TAU : turn) - 1.62) - half) * 0.034, down = (t - 0.41) * 0.17, rim = Math.max(off, down), inset = -0.0017 * smooth(0.0009, -0.0009, rim) + 0.0011 * bell(rim, 0.0022, 0.0018);
  // Naht zwischen Schaft und Vorderblatt
  const seam = t - 0.47 - 0.075 * q * q, vamp = (-0.0011 * bell(seam, 0, 0.0055) + 0.0011 * smooth(-0.002, 0.014, seam)) * smooth(-0.35, 0.1, c);
  return p.addScaledVector(n, ankle * (rim < 0 ? 0.5 : 1) + ball + inset + vamp + 0.0009 * wild + 0.0012 * fold(t * 26 + 2 * q + wild) * within(0.42, 0.62, 0.05, t) * upper + lift + 0.002 * Math.exp(-t / 0.012));
}
const AROUND = 44;
export function buildBoots(paint: { leather: RGB; sole: RGB }): Net[] {
  const leather = new Net("schuh", paint.leather), sole = new Net("sohle", paint.sole);
  for (const s of [-1, 1]) {
    leather.grid(AROUND, 84, (u, v) => bootAt(s, v, u * TAU + Math.PI), { closed: true, wear: (_, v) => 0.5 * smooth(0.76, 1, v) + 0.6 * smooth(0.025, 0, v) });
    soleOf(sole, s);
  }
  return [leather, sole];
}
/** Ferse und Spitze sind hochgezogen: Beim Abrollen steht der Fuß, statt zu rutschen */
const roll = (z: number) => 0.0042 * smooth(-0.026, -0.044, z) + 0.0066 * smooth(0.088, 0.122, z);
/** Sohle mit Rahmen und Absatz. Zwischen beiden hebt sich das Gelenk vom Boden */
function soleOf(net: Net, s: number): void {
  const long = 0.1705, start = -0.0478, w = keyed([[0, 0], [0.03, 0.0165], [0.12, 0.0312], [0.28, 0.034], [0.42, 0.0332], [0.68, 0.0392], [0.84, 0.038], [0.89, 0.036], [0.93, 0.0316], [0.96, 0.0254], [0.982, 0.0178], [1, 0]]);
  const edge = (turn: number, grow: number) => { const k = 0.5 - 0.5 * Math.cos(turn), z = start + long * k; return v3(lean(s, z) + Math.sign(Math.sin(turn)) * w(k) * grow, 0, mix(0.036, z, 0.75 + 0.25 * grow)); };
  // Profil von oben nach unten: Auflage, Rahmen mit Naht, Kehle, Laufsohle
  const step = [0.0142, 0.0146, 0.0149, 0.0139, 0.012, 0.0108, 0.0096, 0.0046, 0.0008, 0] as const, out = [0.6, 0.94, 1.02, 1.05, 1.045, 0.985, 1.012, 1.012, 0.99, 0.94] as const, last = step.length - 1;
  const lift = (z: number) => 0.0066 * smooth(-0.008, -0.002, z) * smooth(0.043, 0.01, z), bottom = (p: Vector3, y: number) => Math.max(y, lift(p.z) * smooth(0.0108, 0.005, y)) + roll(p.z) * (1 - smooth(0.0036, 0.0139, y));
  net.grid(64, last, (u, v) => { const j = Math.round(v * last), p = edge(Math.PI - u * TAU, out[j]!); return p.setY(bottom(p, step[j]!)); }, { closed: true });
  net.grid(64, 4, (u, v) => { const p = edge(Math.PI - u * TAU, 0.94 * (1 - v)); return p.setY(bottom(p, 0)); }, { closed: true });
}
