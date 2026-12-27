// Hemd: eingesetzte Ärmel mit Zug aus der Achsel, Stauchfalten in der Beuge und zweimal gekrempeltem Aufschlag, dazu Umlegekragen
// mit Steg und das Stück Hemdbrust im Ausschnitt der Weste.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import type { FreshPart, RGB } from "../kit/figur/shape.ts";
import { keyed, mix, smooth, v3 } from "../kit/figur/shape.ts";
import { armAt, armHold, blend, mirrored, PI, restOn, SIDES, trunk, trunkHold, type Bones, type Hold, type Turned } from "./body.ts";
import { creased, seam, slub, type Crease } from "./folds.ts";
import { armhole } from "./vest.ts";

/** Radius des Ärmels je Abstand vom Ellbogen in Metern */
const wide = keyed([[-0.1034, 0.0368], [-0.07, 0.0355], [-0.03, 0.0334], [0, 0.0334], [0.028, 0.0337], [0.05, 0.0342], [0.066, 0.0328], [0.09, 0.0312]]);
/** So weit reicht der Aufschlag unter den Ellbogen */
export const ROLL = { from: 0.05, to: 0.1 } as const;
const ROUND = 0.228;
/** Falten eines Ärmels. Quer: 0 vorn, ein Viertel außen, die Hälfte hinten, drei Viertel innen */
const arm = (q: number) => q * ROUND;
const FOLDS: Record<Turned, readonly Crease[]> = {
  1: [[arm(-0.16), -0.128, arm(0.13), -0.088, 0.0072, 0.0044, 0.006], [arm(-0.2), -0.104, arm(0.08), -0.052, 0.0068, 0.0037, 0.005], [arm(0.64), -0.12, arm(0.34), -0.074, 0.0075, 0.0042, -0.006], [arm(0.68), -0.09, arm(0.4), -0.04, 0.007, 0.0034, -0.004], [arm(0.27), -0.165, arm(0.22), -0.085, 0.0085, 0.0028, 0.003],
    [arm(-0.13), -0.006, arm(0.21), -0.028, 0.0062, 0.0052, 0.004], [arm(-0.12), 0.013, arm(0.2), 0.012, 0.0058, 0.0056, -0.003], [arm(-0.15), 0.031, arm(0.13), 0.044, 0.0056, 0.0043, 0.002], [arm(0.74), -0.004, arm(0.46), -0.024, 0.006, 0.0044, -0.003], [arm(0.72), 0.02, arm(0.44), 0.026, 0.006, 0.004, 0.003], [arm(0.35), 0.045, arm(0.6), 0.03, 0.0056, 0.0034, 0.002], [arm(0.3), 0.04, arm(0.2), -0.02, 0.0075, 0.0024, 0.003]],
  [-1]: [[arm(-0.18), -0.122, arm(0.1), -0.096, 0.0076, 0.0042, 0.007], [arm(-0.14), -0.092, arm(0.17), -0.038, 0.007, 0.0036, 0.004], [arm(0.65), -0.114, arm(0.36), -0.058, 0.0078, 0.0044, -0.005], [arm(0.7), -0.078, arm(0.46), -0.034, 0.0066, 0.003, -0.003], [arm(0.24), -0.17, arm(0.28), -0.1, 0.009, 0.0026, -0.003],
    [arm(-0.15), 0.002, arm(0.17), -0.02, 0.006, 0.005, 0.005], [arm(-0.1), 0.02, arm(0.24), 0.021, 0.006, 0.0054, -0.002], [arm(-0.17), 0.038, arm(0.09), 0.048, 0.0052, 0.004, 0.002], [arm(0.75), 0.006, arm(0.42), -0.012, 0.0062, 0.0046, -0.004], [arm(0.7), 0.03, arm(0.5), 0.038, 0.0056, 0.0036, 0.002], [arm(0.32), 0.03, arm(0.27), -0.03, 0.008, 0.0024, -0.002]],
};
const folds = { 1: creased(FOLDS[1], ROUND), [-1]: creased(FOLDS[-1], ROUND) } as Record<Turned, ReturnType<typeof creased>>;

/** Der Ärmel schwenkt aus dem Armloch nach unten: Mitte der Drehung an der Achsel, die Ringe klappen von senkrecht nach waagerecht. */
const PIVOT = v3(0.0885, 1.211, 0), SWING = 0.34, LEAN = PI / 2 - 0.158, START = -0.1034, END = ROLL.to - 0.004;
/** Unter der Achsel liegt das Tuch tief unter der Weste. Hebt er den Arm, kommt es so erst über dem Rand des Armlochs heraus, nicht durch die Weste. */
const tucked = (p: Vector3, sn: number, k: number, s: number): Vector3 => { const deep = 1 - 0.1 * smooth(-0.2, -0.66, sn) * smooth(0, 0.22, k) * smooth(-0.07, -0.098, s); return p.set(p.x * deep, p.y, p.z * deep); };
function ring(q: number, t: number): { p: Vector3; n: Vector3; s: number } {
  const a = q * PI * 2, c = Math.cos(a), sn = Math.sin(a);
  if (t < SWING) {
    const k = t / SWING, tilt = LEAN * k, reach = mix(0.056, 0.0225, smooth(-0.35, 1, k) * 1.02 - 0.02), half = mix(0.0545, 0.0368, k ** 0.55), deep = mix(0.05, 0.0368, k ** 0.8), up = v3(Math.sin(tilt), Math.cos(tilt), 0);
    // Oben liegt die Ärmelkugel dicht unter der Weste und steckt eine Fingerbreite darin, sonst klafft das Armloch auf der Schulter
    const crown = smooth(0.1, 0.8, sn), circle = PIVOT.clone().addScaledVector(up, reach + sn * half + 0.0042 * crown * smooth(0.55, 0.08, k)).add(v3(0, 0, c * deep)), [turn, high] = armhole((1 - sn) / 2, c < 0), hole = trunk(turn + (turn - PI / 2) * 0.12, high + 0.011 * crown, -0.0042), n = up.clone().multiplyScalar(sn).add(v3(0, 0, c));
    return { p: tucked(circle.lerp(hole, smooth(0.5, 0, k)), sn, k, START), n, s: mix(-0.148, START, k) };
  }
  const s = mix(START, END, (t - SWING) / (1 - SWING)), { at, out, fore } = armAt(s), n = fore.clone().multiplyScalar(c).addScaledVector(out, sn);
  return { p: tucked(at.addScaledVector(n, wide(s)), sn, 1, s), n, s };
}
/** Je Punkt der Abstand vom Ellbogen und wie weit er unter dem Arm liegt, 0 bis 1 */
type Held = readonly [s: number, under: number];
/** Der ganze Ärmel in einem Stück, unten verschwindet er im Aufschlag. Merkt sich je Punkt den Abstand vom Ellbogen. */
function sleeve(net: Net, side: Turned, hold: Map<number, Held>): void {
  const base = net.count, nu = 44, nv = 64, seen: Held[] = [], at = (u: number, v: number) => {
    // Unter der Achsel bleibt das Tuch glatt: Hebt er den Arm, schieben sich Falten dort ineinander und fransen an der Weste aus
    const { p, n, s } = ring(u, v), a = u * ROUND, pit = smooth(-0.15, -0.75, Math.sin(u * PI * 2)) * smooth(-0.025, -0.085, s), high = folds[side](a, s) * (1 - pit) * smooth(0.02, 0.2, v) * smooth(ROLL.from + 0.02, ROLL.from + 0.004, s) + 0.0016 * smooth(0.005, 0.045, s) * Math.sin(u * PI * 14 + side) * smooth(ROLL.from + 0.02, ROLL.from, s);
    return p.addScaledVector(n, high + slub(p, 0.001, 30, side) * (1 - pit) + seam((u - 0.78) * ROUND, 0.0006, 0.001) * smooth(SWING, SWING + 0.1, v));
  };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) seen.push([ring(i / nu, j / nv).s, smooth(0.35, -0.8, Math.sin((i / nu) * PI * 2) * (side > 0 ? 1 : -1))]);
  net.grid(nu, nv, mirrored(side, at), { closed: true });
  seen.forEach((s, k) => hold.set(base + k, s));
}
/** Aufschlag: zweimal umgelegt, oben die offene Kante, unten der Bruch, innen bis an den Arm geschlossen. Abstand vom Ellbogen und Höhe über dem Ärmel */
const LAYERS: readonly (readonly [number, number])[] = [[0.0545, -0.0008], [0.0525, 0.0018], [0.053, 0.0042], [0.0565, 0.0056], [0.064, 0.0062], [0.0705, 0.0058], [0.0728, 0.0046], [0.0732, 0.0066], [0.0755, 0.0084], [0.083, 0.0092], [0.0915, 0.0088], [0.0975, 0.007], [0.0995, 0.0038], [0.0975, 0.0006], [0.09, -0.0012], [0.0795, -0.0022], [0.0805, -0.0088]];
function cuff(net: Net, side: Turned, hold: Map<number, Held>): void {
  const base = net.count, nu = 48, nv = LAYERS.length - 1, along = (u: number, v: number) => { const [s] = LAYERS[Math.round(v * nv)]!; return s + 0.0022 * Math.sin(u * PI * 2 + side * 1.1) + 0.0011 * Math.sin(u * PI * 6 + side) * (v > 0.4 ? 1 : 0.4); };
  net.grid(nu, nv, mirrored(side, (u, v) => {
    const [, lift] = LAYERS[Math.round(v * nv)]!, s = along(u, v), { at, out, fore } = armAt(s), n = fore.clone().multiplyScalar(Math.cos(u * PI * 2)).addScaledVector(out, Math.sin(u * PI * 2));
    const pinch = 0.0013 * Math.sin(u * PI * 10 + s * 130 * side) * Math.sin(u * PI * 4 + 1) + 0.0012 * Math.sin(u * PI * 16 - s * 90) * smooth(0, 0.004, lift);
    return at.addScaledVector(n, 0.0296 + 0.0018 * Math.cos(u * PI * 4 + side) + lift + pinch);
  }), { closed: true, wear: (_, v) => 0.4 * smooth(0.12, 0, Math.abs(v - 0.8)) });
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) hold.set(base + j * (nu + 1) + i, [along(i / nu, j / nv), 0]);
}

/** Kragenrand auf der Weste: Winkel von vorn und Abstand von der Mitte */
const FALL = keyed([[0.34, 0.0755], [0.8, 0.0685], [1.2, 0.0615], [1.57, 0.0585], [2.4, 0.0585], [PI, 0.0585]]);
/** Bruch des Kragens: Abstand vom Hals und Höhe, vorn tiefer */
const crown = (turn: number): Vector3 => { const f = 0.5 + 0.5 * Math.cos(turn), r = mix(0.0365, 0.0375, f); return v3(Math.sin(turn) * r, mix(1.3775, 1.3555, f ** 1.2), Math.cos(turn) * r - 0.001 + 0.002 * f); };
function collar(net: Net): void {
  // Steg am Hals
  net.cloth(40, 3, (u, v) => { const turn = mix(-PI, PI, u), top = crown(turn), low = trunk(turn, 1.349 - 0.012 * (0.5 + 0.5 * Math.cos(turn)), -0.002).multiply(v3(0.94, 1, 0.94)); return top.lerp(low, v); }, { thick: 0.0014, closed: true, open: "" });
  // Umgelegte Hälften: vorn von der Halsmitte zur Spitze, hinten durchgehend
  for (const side of SIDES) net.cloth(30, 8, mirrored(side, (u, v) => {
    const a = mix(0.13, PI, u ** 1.12), top = crown(a), b = mix(0.34, PI, u ** 1.05), r = FALL(b), edge = v3(Math.sin(b) * r, restOn(b, r) + 0.0052 + 0.003 * smooth(0.5, 0, u), Math.cos(b) * r);
    const bow = 0.0078 * Math.sin(PI * Math.min(1, v * 1.15)) * (0.55 + 0.45 * smooth(0.05, 0.35, u)), n = v3(Math.sin(b), 0.75, Math.cos(b)).normalize(), rim = Math.min(v < 0.5 ? 1 : (1 - v) * 0.035, u * 0.12);
    return top.lerp(edge, v ** 0.92).addScaledVector(n, bow + 0.0012 * Math.sin(b * 5 + side) * v + (rim < 0.012 ? seam(rim - 0.0045, 0.0006, 0.0012) : 0));
  }), { thick: 0.0022, open: "us" });
}
/** Hemdbrust: rundum ein Streifen unter dem Kragen, vorn bis unter den Ausschnitt mit Knopfleiste */
function front(net: Net): void {
  net.grid(40, 3, (u, v) => trunk(mix(-PI, PI, u), mix(1.37, 1.334, v), -0.0045), { closed: true });
  const wrinkle = creased([[0.004, 1.292, 0.034, 1.318, 0.005, 0.0016, 0.002], [-0.004, 1.284, -0.036, 1.306, 0.005, 0.0016, -0.002], [0.003, 1.248, 0.03, 1.262, 0.0046, 0.0013], [-0.003, 1.244, -0.028, 1.252, 0.0046, 0.0014]]);
  net.grid(30, 20, (u, v) => { const turn = mix(-1.15, 1.15, u), y = mix(1.352, 1.178, v), x = Math.sin(turn) * 0.082; return trunk(turn, y, -0.0042 + wrinkle(x, y) + 0.0016 * smooth(0.0105, 0.0092, Math.abs(x + 0.001)) + seam(Math.abs(x + 0.001) - 0.0066, 0.0005, 0.0009)); });
}

export function buildShirt(paint: RGB, bone: Bones): FreshPart {
  const net = new Net("hemd", paint), hold = new Map<number, Held>(), from: [Turned, number, number][] = [];
  front(net); collar(net);
  for (const side of SIDES) { const start = net.count; sleeve(net, side, hold); cuff(net, side, hold); from.push([side, start, net.count]); }
  const rest = (p: Vector3): Hold => trunkHold(bone, p), part = net.part([], (p, k) => {
    const held = hold.get(k);
    if (!held) return blend(rest(p), [[bone("neck"), 1]], 0.35 * smooth(1.345, 1.385, p.y));
    const [s, under] = held, side = from.find(([, a, b]) => k >= a && k < b)![0];
    // Unter dem Arm wechselt das Tuch über eine ganze Handbreit vom Rumpf zum Arm, sonst reißt es beim Heben an der Achsel ein
    return blend(rest(p), armHold(bone, side, s), smooth(mix(-0.15, -0.142, under), mix(-0.1, -0.035, under), s));
  });
  // In der Achsel liegt das Tuch in Falten aufeinander und zeigt zum Rumpf. Gehoben sieht man es von unten, also zeigt es dort nach unten.
  const n = v3(0, 0, 0), down = v3(0, -1, 0);
  for (const [k, [s, under]] of hold) n.fromArray(part.normal, k * 3).lerp(down, smooth(0.6, 1, under) * smooth(-0.066, -0.096, s)).normalize().toArray(part.normal, k * 3);
  return part;
}
