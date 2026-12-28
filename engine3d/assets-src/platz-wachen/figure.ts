// Eine Wache: schwerer Umhang mit Falten und Saum, Schulterkragen, Helm mit Krempe, darunter nur Schatten. Zwei Haltungen: die Lanze an der
// Seite, oder beide Hände vorn übereinander darauf gestützt. Ohne Gesicht, von weitem zählt der Umriss.
import { type BufferGeometry, Vector3 } from "three";
import type { V2, V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { Heap } from "../platz-mulde/body.ts";

/** Halbe Breite und halbe Tiefe des Umhangs, von der Schulter (0) bis zum Saum (1) */
const WIDE: readonly V3[] = [[0, 0.085, 0.09], [0.05, 0.17, 0.125], [0.1, 0.255, 0.15], [0.16, 0.285, 0.165], [0.35, 0.285, 0.185], [0.65, 0.32, 0.225], [1, 0.4, 0.29]];
const HELMET: V2[] = [[0, 1.66], [0.112, 1.655], [0.118, 1.69], [0.185, 1.672], [0.19, 1.682], [0.128, 1.722], [0.124, 1.76], [0.112, 1.815], [0.08, 1.868], [0.034, 1.9], [0.02, 1.915], [0.026, 1.93], [0.014, 1.95], [0.008, 2.01], [0, 2.02]];
export type Pose = { /** auf die Lanze gestützt */ rests: boolean; /** Seite der Lanze */ side: 1 | -1; seed: string };
export type Guard = { cloth: BufferGeometry; iron: BufferGeometry; dark: BufferGeometry };

const between = (v: number): V2 => { const i = Math.max(1, WIDE.findIndex(([t]) => t >= v)), a = WIDE[i - 1]!, b = WIDE[i]!, k = smooth(0, 1, (v - a[0]) / (b[0] - a[0])); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
/** Bahn rund um den Körper. `open`: halber Winkel, den sie vorn offen lässt */
function shell(at: (a: number, v: number) => V3, open: number, [nu, nv]: V2, tone: (a: number, v: number) => number): BufferGeometry {
  const heap = new Heap(), e = 0.004, n = new Vector3(), s = new Vector3(), t = new Vector3(), d = (p: V3, q: V3, to: Vector3) => to.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = Math.PI / 2 + open + ((2 * Math.PI - 2 * open) * i) / nu, v = j / nv, v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
    n.crossVectors(d(at(a, v1), at(a, v0), t), d(at(a + e, v), at(a - e, v), s)).normalize();
    if (n.x * Math.cos(a) + n.z * Math.sin(a) < 0) n.negate();
    heap.corner(at(a, v), [n.x, n.y, n.z], { tone: tone(a, v) });
    if (i < nu && j < nv) { const k = j * (nu + 1) + i, m = k + nu + 1; for (const f of [[k, k + 1, m], [k + 1, m + 1, m]]) heap.triangle(f[0]!, f[1]!, f[2]!); }
  }
  const g = heap.done(); delete g.userData.rough; return g;
}
function cloak(kit: Kit, seed: string): BufferGeometry[] {
  const roll = kit.rng(seed), shift = roll() * 9, tall = 1.46;
  // Tiefe Falten beginnen an der Schulter und werden zum Saum hin breit. Zwischen ihnen liegt der Stoff glatt.
  const fold = (a: number, v: number) => { const w = a * 6.5 + 2.2 * kit.noise(Math.cos(a) * 1.3 + shift, Math.sin(a) * 1.3, v * 0.7); return (1 - Math.abs(Math.sin(w))) ** 1.6 * smooth(0.12, 0.6, v) + 0.35 * (1 - Math.abs(Math.sin(w * 2.3 + 1))) ** 2 * smooth(0.4, 1, v); };
  const body = (a: number, v: number): V3 => { const [x, z] = between(v), k = 1 - 0.26 * fold(a, v) + 0.05 * v, hem = 0.035 * (kit.noise(Math.cos(a) * 3 + shift, Math.sin(a) * 3, 4) - 0.3) * smooth(0.8, 1, v); return [Math.cos(a) * x * k, tall * (1 - v) + 0.05 + hem - 0.09 * Math.abs(Math.cos(a)) * smooth(0, 0.1, v) * (1 - v) + 0.01, Math.sin(a) * z * k - 0.02]; };
  const collar = (a: number, v: number): V3 => { const low = 0.24 * v, [x, z] = between(low), k = 1.09 + 0.05 * Math.sin(a * 8 + shift) * v ** 2 + 0.05 * v, y = tall * (1 - low) + 0.075; return [Math.cos(a) * x * k, y - 0.09 * Math.abs(Math.cos(a)) * smooth(0, 0.1, low) - 0.07 * v * Math.max(0, Math.sin(a)) ** 2, Math.sin(a) * z * k - 0.02]; };
  return [shell(body, 0.13, [120, 18], (a, v) => clamp(0.15 - 1.1 * fold(a, v) - 0.35 * smooth(0.85, 1, v) + (v > 0.965 ? 0.7 : 0), -1, 1)), shell(collar, 0.09, [80, 7], (_, v) => (v > 0.88 ? 0.75 : 0.3))];
}
/** Halstuch und Kapuze unter dem Helm. Zwischen Kragen und Krempe sieht man so Stoff, vorn darin nur den Schatten eines Gesichts. */
function hood(kit: Kit, seed: string): BufferGeometry[] {
  const shift = kit.rng(`${seed}-tuch`)() * 9, wrap = (a: number, v: number) => Math.sin(v * 13 + 2.4 * Math.cos(a + shift) + shift);
  const scarf = (a: number, v: number): V3 => { const r = 0.132 - 0.034 * v + 0.009 * wrap(a, v), front = Math.max(0, Math.sin(a)); return [Math.cos(a) * r, 1.445 + 0.115 * v + 0.012 * Math.cos(a + shift), Math.sin(a) * (r + 0.012) + 0.008 + 0.014 * front]; };
  const cowl = (a: number, v: number): V3 => { const r = 0.096 + 0.022 * Math.sin(v * 2.6) + 0.004 * Math.sin(a * 7 + shift); return [Math.cos(a) * r, 1.515 + 0.165 * v, Math.sin(a) * (r + 0.008)]; };
  // Der Kopf darin läuft zum Kinn schmal zu, als Umriss ohne Züge.
  const head = kit.place(kit.lathe([[0, 1.49], [0.034, 1.495], [0.056, 1.53], [0.074, 1.58], [0.083, 1.64], [0.08, 1.69], [0, 1.7]], { segments: 22, bevel: 0 }), { at: [0, 0, 0.012] });
  // `shell` läuft von oben nach unten, sonst zeigen die Dreiecke nach innen.
  return [shell((a, v) => scarf(a, 1 - v), 0, [48, 14], (a, v) => 0.1 + 0.4 * wrap(a, 1 - v) - 0.3 * (1 - v)), shell((a, v) => cowl(a, 1 - v), 0.72, [36, 8], (_, v) => -0.15 - 0.5 * (1 - v)), kit.paint(head, { tone: -1, dirt: 0.7 })];
}
/** Hand im Handschuh, die Finger liegen um die Lanze */
const fist = (kit: Kit, [x, y, z]: V3, from: V3): BufferGeometry[] => {
  const way = new Vector3(x - from[0], y - from[1], z - from[2]).normalize();
  return [kit.tube([[x - way.x * 0.12, y - way.y * 0.12, z - way.z * 0.12], [x - way.x * 0.02, y - way.y * 0.02, z - way.z * 0.02]], 0.034, { radial: 10 }), ...[0, 1, 2, 3].map((i) => kit.tube(Array.from({ length: 6 }, (_, k): V3 => { const a = -2.2 + k * 0.85; return [x + 0.03 * Math.sin(a), y + 0.036 - i * 0.022, z + 0.03 * Math.cos(a)]; }), 0.0115, { radial: 6 }))];
};
export function guard(kit: Kit, { rests, side, seed }: Pose): Guard {
  const at: V3 = rests ? [0.02 * side, 1.12, 0.33] : [side * 0.43, 1.13, 0.17], lance = kit.merge(kit.tube([[at[0], 0.02, at[2]], [at[0], 2.62, at[2]]], 0.017, { radial: 10 }), kit.place(kit.lathe([[0, 2.52], [0.026, 2.53], [0.026, 2.6], [0.018, 2.63], [0.052, 2.72], [0.03, 2.86], [0, 3.02]], { segments: 8, bevel: 0 }), { at: [at[0], 0, at[2]] }));
  const arm = (s: number, hand: V3): BufferGeometry => { const elbow: V3 = [s * 0.36, 1.08, 0.08 + (rests ? 0.05 : 0)]; return kit.paint(kit.tube([[s * 0.21, 1.4, 0], [s * 0.31, 1.24, 0.03], elbow, [hand[0] + (elbow[0] - hand[0]) * 0.14, hand[1] - 0.005, hand[2] - (hand[2] - elbow[2]) * 0.14]], 0.058, { radial: 10 }), { tone: 0.05 }); };
  const hands: [number, V3][] = rests ? [[1, at], [-1, [at[0], at[1] + 0.095, at[2]]]] : [[side, at]], nod = rests ? 9 : 0;
  const boots = [-1, 1].map((s) => kit.place(kit.bevelBox(0.1, 0.09, 0.27, { bevel: 0.035 }), { at: [s * 0.1, 0.045, 0.2], rotate: [0, s * 9, 0] }));
  return {
    cloth: kit.merge(...cloak(kit, seed), ...hood(kit, seed), ...hands.map(([s, h]) => arm(s, h)), kit.paint(kit.lathe([[0, 0.12], [0.22, 0.12], [0.18, 0.7], [0.15, 1.3], [0.08, 1.46], [0, 1.47]], { segments: 18, bevel: 0 }), { tone: -0.9 })),
    iron: kit.merge(lance, kit.place(kit.lathe(HELMET, { segments: 30, bevel: 0.002 }), { at: [0, -0.005, nod ? 0.012 : 0], rotate: [nod * 0.2, 0, 0] }), ...hands.flatMap(([s, h]) => fist(kit, h, [s * 0.36, 1.08, 0.1]))),
    dark: kit.merge(...boots),
  };
}
