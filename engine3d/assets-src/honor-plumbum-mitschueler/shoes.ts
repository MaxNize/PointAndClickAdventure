// Honors Schuhe: knöchelhohe Schnürschuhe, oft besohlt und blank geputzt. Oberleder mit Kappe, Laschen und Fersenteil, Rahmen, Sohle mit Absatz,
// am Ballen zwei Gehfalten.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { bell, TAU } from "./body.ts";

const HIP = 0.0526;
/** Schnitte durch Schaft und Fuß: vorn oben (z, y), hinten unten (z, y), halbe Breite, wie flach die Unterseite */
const CUTS = [[0.021, 0.111, -0.0245, 0.1125, 0.0232, 0], [0.0225, 0.101, -0.0262, 0.1, 0.0236, 0], [0.0245, 0.09, -0.028, 0.08, 0.0242, 0], [0.029, 0.0765, -0.0318, 0.052, 0.0252, 0.1], [0.0385, 0.0655, -0.0352, 0.018, 0.0262, 0.7], [0.0505, 0.0575, -0.018, 0.0104, 0.0266, 1], [0.0625, 0.0508, 0.012, 0.0102, 0.0282, 1], [0.0745, 0.0455, 0.042, 0.0102, 0.0298, 1], [0.0862, 0.0405, 0.066, 0.0102, 0.029, 1], [0.0968, 0.0305, 0.084, 0.0102, 0.0256, 1], [0.1022, 0.013, 0.1012, 0.0104, 0.0195, 1]] as const;
const cut = [0, 1, 2, 3, 4, 5].map((k) => keyed(CUTS.map((c, i) => [i / (CUTS.length - 1), c[k]!] as const)));
const sq = (a: number, p: number) => Math.sign(a) * Math.abs(a) ** p;
/** Die Spitze dreht sich leicht nach außen */
const lean = (s: number, z: number) => s * (HIP + 0.0026 * smooth(0.01, 0.08, z));
/** Punkt auf dem Schuh: `t` 0 am Schaftrand, 1 an der Spitze; `turn` 0 vorn oben, π hinten unten */
export function shoeAt(s: number, t: number, turn: number, lift = 0): Vector3 {
  const [fz, fy, bz, by, w, flat] = cut.map((f) => f(t)) as [number, number, number, number, number, number], c = Math.cos(turn), q = Math.sin(turn), under = c < 0 ? flat : 0, z = (fz + bz) / 2 + (sq(c, 1 - 0.62 * under) * (fz - bz)) / 2 - 0.0185 * Math.abs(q) ** 2.4 * smooth(0.84, 1, t);
  const p = v3(lean(s, z) + sq(q, 1 - 0.55 * under) * w, (fy + by) / 2 + (sq(c, 1 - 0.62 * under) * (fy - by)) / 2, z), n = v3(q, c * 0.9, c * 0.5 + 0.2 * t).normalize(), top = Math.max(0, c);
  // Knöchel: zwei weiche Falten, Ballen: der Knick, an dem der Schuh beim Gehen bricht
  const ankle = 0.0013 * bell(t, 0.3, 0.09) * fold(t * 48 + 0.8 * q + s), ball = (-0.0021 * bell(t, 0.655, 0.013) + 0.0014 * bell(t, 0.625, 0.016) - 0.0013 * bell(t, 0.705, 0.011) + 0.0009 * bell(t, 0.73, 0.012)) * smooth(-0.1, 0.55, c) * (1 + 0.3 * Math.sin(q * 3 + s));
  // Kappe: eigenes Stück Leder mit Naht davor, hinten das Fersenteil
  const edge = t - 0.775 + 0.035 * q * q, cap = (-0.001 * bell(edge, 0, 0.005) + 0.0012 * smooth(-0.002, 0.012, edge) * smooth(1, 0.9, t)) * smooth(-0.1, 0.4, c), heel = c > 0.2 ? 0 : 0.0009 * smooth(0.2, 0.24, t + 0.05 * c) * smooth(0.5, 0.46, t);
  return p.addScaledVector(n, ankle + ball * top ** 0.3 + cap + heel + 0.0006 * noise3(q * 2 + s * 4, t * 9, c * 2) + lift + 0.0018 * Math.exp(-t / 0.012));
}
const AROUND = 40;
export function buildShoes(paint: { leather: RGB; sole: RGB; lace: RGB }): Net[] {
  const leather = new Net("schuh", paint.leather), sole = new Net("sohle", paint.sole), lace = new Net("senkel", paint.lace), eyes = new Net("oesen", paint.sole);
  for (const s of [-1, 1]) {
    leather.grid(AROUND, 72, (u, v) => shoeAt(s, v, u * TAU + Math.PI), { closed: true, wear: (_, v) => 0.5 * smooth(0.76, 1, v) + 0.6 * smooth(0.025, 0, v) });
    leather.grid(AROUND, 3, (u, v) => shoeAt(s, v * 0.08, u * TAU + Math.PI).lerp(v3(s * HIP, 0.11, -0.0015), 0.08), { closed: true, flip: true });
    // Laschen auf dem Spann, dazwischen schaut die Zunge heraus und der Senkel kreuzt
    const inner = (v: number) => 0.24 + 0.1 * v + 0.12 * smooth(0.8, 1, v);
    for (const e of [-1, 1]) leather.cloth(9, 34, (u, v) => { const k = e > 0 ? u : 1 - u, t = mix(0.012, 0.565, v), d = k * 0.95; return shoeAt(s, t, e * (inner(v) + d), 0.0021 * smooth(1, 0.72, k) - 0.0006 * bell(k, 0.13, 0.05)); }, { thick: 0.0019, open: "ous" });
    leather.cloth(8, 8, (u, v) => shoeAt(s, mix(-0.02, 0.09, v), (u - 0.5) * 0.62, 0.0018).add(v3(0, 0.0075 * (1 - v) * Math.cos((u - 0.5) * 3), 0.003 * (1 - v))), { thick: 0.0018, open: "os" });
    const rung = (k: number) => mix(0.255, 0.535, k / 4), side = (k: number) => inner(rung(k) / 0.565) + 0.13;
    for (let k = 0; k <= 4; k++) for (const e of [-1, 1]) { const c = shoeAt(s, rung(k), e * side(k), 0.0023), out = shoeAt(s, rung(k), e * side(k), 0.01).sub(c).normalize(), x = v3(0, 1, 0).cross(out).normalize(), y = out.clone().cross(x); eyes.tube(8, 4, (t) => c.clone().addScaledVector(x, Math.cos(t * TAU) * 0.0014).addScaledVector(y, Math.sin(t * TAU) * 0.0014), () => 0.0005, { up: out, length: 0.009 }); }
    const cross = (from: number, to: number, e: number, high: number) => lace.tube(9, 5, (t) => shoeAt(s, mix(rung(from), rung(to), t), e * mix(-side(from), side(to), t), 0.0026 + high * Math.sin(t * Math.PI)), () => 0.0011, { length: 0.03 });
    for (let k = 0; k < 4; k++) for (const e of [-1, 1]) cross(k, k + 1, e, e > 0 ? 0.0026 : 0.0012);
    cross(4, 4, 1, 0.0016);
    // Ordentlich gebunden: zwei gleiche Schlaufen, zwei kurze Enden
    const knot = shoeAt(s, 0.262, 0, 0.0052);
    lace.grid(8, 5, (u, v) => { const a = u * TAU, b = (v - 0.5) * Math.PI; return knot.clone().add(v3(Math.sin(a) * Math.cos(b) * 0.0027, -Math.sin(b) * 0.002, Math.cos(a) * Math.cos(b) * 0.002)); }, { closed: true });
    for (const e of [-1, 1]) {
      lace.tube(16, 5, (t) => { const a = t * Math.PI, far = Math.sin(a); return knot.clone().add(v3(e * 0.0165 * far, -0.0085 * far * far - 0.0035 * Math.sin(a * 2), 0.004 * far)); }, () => 0.00105, { length: 0.045 });
      lace.tube(9, 5, (t) => knot.clone().add(v3(e * (0.004 * t + 0.003 * Math.sin(t * 3)), -0.0165 * t, 0.004 * Math.sin(t * 2.4) + 0.012 * t)), (t) => (t > 0.86 ? 0.0013 : 0.001), { length: 0.024 });
    }
    soleOf(sole, s);
  }
  return [leather, sole, lace, eyes];
}
/** Ferse und Spitze sind hochgezogen: Beim Abrollen steht der Fuß, statt zu rutschen */
const roll = (z: number) => 0.004 * smooth(-0.02, -0.036, z) + 0.006 * smooth(0.074, 0.101, z);
/** Sohle mit Rahmen und Absatz. Zwischen beiden hebt sich das Gelenk vom Boden */
function soleOf(net: Net, s: number): void {
  const long = 0.1405, start = -0.0375, w = keyed([[0, 0], [0.03, 0.0135], [0.12, 0.0248], [0.28, 0.0268], [0.42, 0.0262], [0.68, 0.0312], [0.84, 0.0302], [0.89, 0.0286], [0.93, 0.0252], [0.96, 0.0202], [0.982, 0.0142], [1, 0]]);
  const rim = (turn: number, grow: number) => { const k = 0.5 - 0.5 * Math.cos(turn), z = start + long * k; return v3(lean(s, z) + Math.sign(Math.sin(turn)) * w(k) * grow, 0, mix(0.03, z, 0.75 + 0.25 * grow)); };
  // Profil von oben nach unten: Auflage, Rahmen mit Naht, Kehle, Laufsohle
  const step = [0.0116, 0.0118, 0.0121, 0.0113, 0.0098, 0.0088, 0.0078, 0.0038, 0.0006, 0] as const, out = [0.6, 0.94, 1.015, 1.045, 1.04, 0.985, 1.01, 1.01, 0.99, 0.94] as const, rows = step.length - 1;
  const lift = (z: number) => 0.0052 * smooth(-0.006, -0.0015, z) * smooth(0.036, 0.008, z), bottom = (p: Vector3, y: number) => Math.max(y, lift(p.z) * smooth(0.0088, 0.004, y)) + roll(p.z) * (1 - smooth(0.003, 0.0113, y));
  net.grid(64, rows, (u, v) => { const j = Math.round(v * rows), p = rim(Math.PI - u * TAU, out[j]!); return p.setY(bottom(p, step[j]!)); }, { closed: true });
  net.grid(64, 4, (u, v) => { const p = rim(Math.PI - u * TAU, 0.94 * (1 - v)); return p.setY(bottom(p, 0)); }, { closed: true });
}
