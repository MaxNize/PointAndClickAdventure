// Dominaes Jacke: kurz, offen, etwas zu weit. Sie hängt schief, der Kragen steht hinten auf einer Seite hoch, die Ärmel sind
// zusammengeschoben, einer bis zum halben Unterarm. Darauf die Flicken des Entwurfs, mit sichtbaren Stichen angenäht.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, type RGB, type Surface } from "../kit/figur/shape.ts";

const TAU = Math.PI * 2, bell = (x: number, at: number, w: number) => Math.exp(-(((x - at) / w) ** 2));
/** Höhe, halbe Breite, Tiefe hinten und vorn, vom Hals zum Saum */
const CUTS = [[0, 1.2665, 0.047, 0.046, 0.043], [0.07, 1.2555, 0.07, 0.053, 0.047], [0.14, 1.24, 0.095, 0.061, 0.053], [0.21, 1.2155, 0.1105, 0.068, 0.058], [0.3, 1.185, 0.1095, 0.0725, 0.061], [0.42, 1.14, 0.0905, 0.074, 0.062], [0.56, 1.085, 0.078, 0.0715, 0.0605], [0.7, 1.035, 0.08, 0.071, 0.062], [0.86, 0.98, 0.0885, 0.077, 0.0665], [1, 0.9385, 0.0955, 0.0835, 0.0705]] as const;
const [high, wide, back, front] = [1, 2, 3, 4].map((k) => keyed(CUTS.map((c) => [c[0], c[k]!] as const))) as [(v: number) => number, (v: number) => number, (v: number) => number, (v: number) => number];
/** Wie weit die Jacke vorn offen steht (Winkel ab der Mitte), je Seite anders */
const gap = (v: number, s: number) => mix(0.6, s > 0 ? 0.62 : 0.8, smooth(0.1, 0.9, v)) + 0.05 * Math.sin(v * 5 + s) - 0.14 * bell(v, 0.42, 0.16);
export const turnAt = (u: number, v: number) => mix(gap(v, 1), TAU - gap(v, -1), u);
/** Fläche der Jacke, `turn` von vorn über seine linke Seite nach hinten, `v` 0 am Hals, 1 am Saum */
export function jacketAt(turn: number, v: number, lift = 0): Vector3 {
  const s = Math.sin(turn), c = Math.cos(turn), sag = smooth(0.35, 1, v), near = Math.min(turn - gap(v, 1), TAU - gap(v, -1) - turn), wild = noise3(s * 3.4, v * 5, c * 3.4 + 2), rear = Math.max(0, -c), flank = Math.abs(s);
  const r = 1 / Math.hypot(s / wide(v), c / (c > 0 ? front(v) : back(v)));
  // Zug von der Schulter schräg nach unten, Stauchfalten über dem Saum, Querfalten in der Taille, Ruhe auf dem Rücken
  const pull = 0.0042 * smooth(0.2, 0.36, v) * smooth(0.86, 0.5, v) * fold(turn * 4 + (s > 0 ? 1 : -1) * v * 7 + wild * 1.7) * (0.35 + 0.65 * flank), slouch = 0.0058 * bell(v, 0.71, 0.15) * fold(v * 27 + 1.1 * Math.sin(turn * 2 + 0.7) + wild * 2.1) * (0.45 + 0.55 * Math.max(flank, rear));
  const drape = 0.0062 * sag * fold(turn * 4.5 + 0.8 * Math.sin(turn * 2 + 1) + wild * 1.3), blade = 0.0035 * rear * bell(v, 0.33, 0.12) * bell(Math.abs(Math.abs(turn - Math.PI) - 0.5), 0, 0.3), spine = -0.0032 * rear ** 6 * smooth(0.12, 0.3, v);
  const seams = -0.0012 * bell(turn, Math.PI, 0.012) * smooth(0.02, 0.1, v) - 0.0011 * rear ** 0.5 * bell(v + 0.012 * Math.cos(turn * 2), 0.262, 0.0045) - 0.0013 * bell(v, 0.935, 0.004) + 0.0012 * smooth(0.935, 0.95, v), edge = 0.0085 * smooth(0.34, 0, near) * smooth(0.12, 0.6, v) + 0.004 * smooth(0.12, 0, near) * Math.sin(v * 13 + s * 2);
  const out = r + pull + slouch + drape * smooth(0.02, 0.2, v) + blade + spine + seams + edge + 0.003 * wild * smooth(0.1, 0.3, v) + lift;
  // Schief: Der Saum hängt auf seiner linken Seite tiefer
  return v3(out * s, high(v) - 0.008 * sag * s - 0.005 * sag * wild - 0.004 * sag * smooth(0.5, 0, near), out * c);
}
export function buildBody(paint: { cloth: RGB; lining: RGB }): Net[] {
  const cloth = new Net("jacke", paint.cloth), lining = new Net("futter", paint.lining), at: Surface = (u, v) => jacketAt(turnAt(u, v), v);
  cloth.cloth(150, 74, at, { thick: 0.0026, inside: lining, open: "us" });
  // Kragen: hinten aufgestellt, vorn umgelegt mit zwei Spitzen
  cloth.cloth(96, 14, (u, v) => {
    const turn = mix(0.56, TAU - 0.62, u), s = Math.sin(turn), c = Math.cos(turn), near = Math.min(turn, TAU - turn), up = smooth(0.8, 2.1, near) * (0.62 + 0.38 * smooth(-0.4, 0.8, -s)), over = smooth(0.4, 1, v), tip = Math.max(0, 1 - Math.abs(near - 0.72) / 0.5) ** 1.2, wild = noise3(s * 5, v * 2, c * 5);
    const r = 0.0465 + 0.0085 * v + over * (mix(0.021, 0.006, up) + 0.021 * tip) + 0.0022 * wild, y = 1.258 - 0.01 * smooth(1.2, 0.5, near) + mix(0.016, 0.031, up) * smooth(0, 0.45, v) + over * (mix(-0.021, 0.004, up) - 0.031 * tip) + 0.002 * wild;
    return v3(r * s * 1.05, y, r * c * (c > 0 ? 1 + 0.05 * over : 0.98));
  }, { thick: 0.0026, open: "ous" });
  return [cloth, lining];
}

export type Arm = { shoulder: Vector3; elbow: Vector3; wrist: Vector3; /** 1: seine linke Seite */ s: 1 | -1 };
/** Wo der Ärmel endet: 1 am Ellbogen, 2 am Handgelenk. Rechts hat er ihn hochgeschoben */
const END: Readonly<Record<string, number>> = { 1: 1.9, [-1]: 1.6 };
const girth = keyed([[-0.22, 0.027], [-0.05, 0.0355], [0.2, 0.0365], [0.6, 0.0345], [0.95, 0.034], [1.3, 0.0335], [2, 0.0315]]);
/** Achse des Arms bei `t` und die beiden Richtungen quer dazu */
function boneAt({ shoulder, elbow, wrist, s }: Arm, t: number): readonly [Vector3, Vector3, Vector3] {
  const spot = (k: number) => (k < 0 ? shoulder.clone().addScaledVector(v3(-s * 0.72, 0.36, 0), -k * 0.12) : k < 1 ? shoulder.clone().lerp(elbow, k) : elbow.clone().lerp(wrist, k - 1)), soft = (k: number) => spot(k - 0.09).add(spot(k)).add(spot(k + 0.09)).divideScalar(3);
  const down = soft(t + 0.05).sub(soft(t - 0.05)).normalize(), x = v3(0, 0, 1).cross(down).normalize();
  return [soft(t), x, down.clone().cross(x)];
}
export function sleeveAt(arm: Arm, turn: number, t: number, lift = 0): Vector3 {
  const { s } = arm, [c, x, z] = boneAt(arm, t), end = END[s]!, wild = noise3(Math.sin(turn) * 2.2 + s * 5, t * 6, Math.cos(turn) * 2.2), inner = 0.5 + 0.5 * Math.cos(turn);
  const bend = 0.0058 * bell(t, 1.02, 0.2) * fold(t * 19 + turn * 0.98 * s + wild * 1.7) * (0.4 + 0.6 * inner), drape = 0.0046 * smooth(0.1, 0.4, t) * smooth(end + 0.05, end - 0.35, t) * fold(turn * 1.5 + t * 5.2 * s + wild * 1.9);
  const pushed = 0.0066 * smooth(end - (s > 0 ? 0.42 : 0.62), end - 0.2, t) * smooth(end - 0.09, end - 0.15, t) * fold((end - t) * 33 + 0.9 * Math.sin(turn + s) + wild * 1.6), full = (s > 0 ? 0.0015 : 0.004) * smooth(end - 0.6, end - 0.2, t) * smooth(end - 0.08, end - 0.16, t), cap = -0.0016 * bell(t, 0.03 + 0.05 * Math.cos(turn - s), 0.022);
  const r = girth(t) + bend + drape + pushed + full + cap + lift + 0.0016 * wild;
  return c.addScaledVector(x, Math.sin(turn) * r).addScaledVector(z, Math.cos(turn) * r * 1.03);
}
/** Ärmel. Rechts ist der Oberarm ein angesetztes Stück aus anderem Stoff, das über dem unteren liegt */
export function buildSleeves(arms: readonly Arm[], paint: { cloth: RGB; other: RGB }): Net[] {
  const cloth = new Net("aermel", paint.cloth), other = new Net("aermel2", paint.other), at = (arm: Arm, a: number, b: number, lift = 0): Surface => (u, v) => sleeveAt(arm, u * TAU + Math.PI, mix(a, b, v), lift);
  for (const arm of arms) {
    const end = END[arm.s]!;
    if (arm.s > 0) cloth.grid(36, 108, at(arm, -0.22, end), { closed: true });
    else {
      cloth.grid(36, 62, at(arm, 0.72, end), { closed: true });
      other.cloth(36, 58, (u, v) => sleeveAt(arm, u * TAU + Math.PI, mix(-0.22, 0.9 + 0.03 * Math.sin(u * TAU * 2 + 0.6), v), 0.0022 + 0.0016 * smooth(0.9, 1, v)), { thick: 0.0022, closed: true, open: "u" });
    }
  }
  return [cloth, other];
}
/** Aufgeschlagene Bündchen: ein breites Band mit rundem Umbruch, etwas verkantet */
export function buildCuffs(arms: readonly Arm[], paint: RGB, thread: RGB): Net[] {
  const band = new Net("buendchen", paint), stitches = new Net("stiche", thread);
  for (const arm of arms) {
    const end = END[arm.s]!, at = (turn: number, v: number, lift = 0) => sleeveRing(arm, turn, mix(end - 0.125, end + 0.035, v) + 0.014 * Math.sin(turn + arm.s), 0.0365 + (arm.s > 0 ? 0 : 0.002) + 0.0012 * Math.sin(turn * 3 + arm.s) + 0.0022 * smooth(0.5, 0, v) - 0.004 * smooth(0.8, 1, v) + lift);
    band.cloth(40, 10, (u, v) => at(u * TAU + Math.PI, v), { thick: 0.0044, closed: true, open: "ou" });
    for (let k = 0; k < 17; k++) { const a = (k / 17) * TAU; dash(stitches, at(a, 0.2, 0.0004), at(a + 0.2, 0.2, 0.0004)); }
  }
  return [band, stitches];
}
function sleeveRing(arm: Arm, turn: number, t: number, r: number): Vector3 { const [c, x, z] = boneAt(arm, t); return c.addScaledVector(x, Math.sin(turn) * r).addScaledVector(z, Math.cos(turn) * r); }
/** Ein Stich: ein kurzer, dicker Faden, in der Mitte höher als an den Enden */
export function dash(net: Net, a: Vector3, b: Vector3, r = 0.00085): void {
  net.tube(3, 4, (t) => a.clone().lerp(b, t), (t) => r * (0.55 + 0.45 * Math.sin(t * Math.PI)), { length: a.distanceTo(b) });
}
/** Flicken auf der Jacke: Mitte als Winkel und Höhe, halbe Breite und Höhe in Metern, Drehung */
const PATCHES = [{ net: "flicken", at: [0.86, 0.45], size: [0.0185, 0.022], tilt: 0.09 }, { net: "flicken2", at: [TAU - 1.0, 0.72], size: [0.021, 0.026], tilt: -0.14 }] as const;
export function buildPatches(paint: Readonly<Record<"flicken" | "flicken2", RGB>>, stitches: Net): Net[] {
  return PATCHES.map(({ net: name, at: [turn, v], size: [w, h], tilt }) => {
    const net = new Net(name, paint[name]), spot = (x: number, y: number, lift: number) => { const a = x * w * Math.cos(tilt) - y * h * Math.sin(tilt), b = x * w * Math.sin(tilt) + y * h * Math.cos(tilt); return jacketAt(turn + a / 0.072, v + b / 0.35, lift + 0.0012 * noise3(x * 1.4, y * 1.4, turn)); };
    net.cloth(16, 18, (u, k) => spot(u * 2 - 1, k * 2 - 1, 0.0026), { thick: 0.0022, open: "ous" });
    const rim = (t: number): readonly [number, number] => { const e = Math.floor(t * 4) % 4, k = (t * 4 - e) * 2 - 1; return ([[k, -1], [1, k], [-k, 1], [-1, -k]] as const)[e]!; };
    for (let k = 0; k < 20; k++) { const [x, y] = rim((k + 0.5) / 20), skew = 1 + 0.12 * Math.sin(k * 7); dash(stitches, spot(x * 0.8, y * 0.8, 0.0036), spot(x * 1.16 * skew, y * 1.14, 0.0012), 0.00095); }
    return net;
  });
}
