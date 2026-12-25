// Zuschnitt des Talars: Maße des Rumpfs, Ausschnitt, Armloch und Falten in der Bindehaltung. Daran halten sich Talar, Ärmel, Hemd und
// Schärpe. Gerechnet wird die rechte Hälfte (+x), die linke ist gespiegelt.
import type { Vector3 } from "three";
import { limbDistance, slopeOf, type Limb } from "../kit/figur/field.ts";
import { clamp, keyed, mix, smooth, v3, type Surface } from "../kit/figur/shape.ts";

export const RAD = Math.PI / 180;
/** Oberkante und Unterkante des Gürtels, darunter hängt der Schoß */
export const BELT = { top: 1.184, low: 1.154 } as const, HEM = 0.158;

const wide = keyed([[1.13, 0.1065], [1.165, 0.1], [1.19, 0.098], [1.215, 0.0985], [1.25, 0.0955], [1.3, 0.0965], [1.35, 0.1], [1.385, 0.102], [1.42, 0.102]]);
const front = keyed([[1.13, 0.0835], [1.165, 0.0815], [1.19, 0.0835], [1.215, 0.0845], [1.26, 0.082], [1.32, 0.084], [1.38, 0.087], [1.42, 0.0835]]);
const back = keyed([[1.13, 0.0885], [1.165, 0.0845], [1.19, 0.0835], [1.215, 0.083], [1.26, 0.0775], [1.32, 0.08], [1.38, 0.0865], [1.42, 0.0835]]);
/** Halbmesser eines Ovals mit den Halbachsen `a` und `b`, etwas kastiger als eine Ellipse */
export const oval = (turn: number, a: number, b: number, power = 2.2): number => (Math.abs(Math.sin(turn) / a) ** power + Math.abs(Math.cos(turn) / b) ** power) ** (-1 / power);
/** Schulter und Halsansatz als weiche Kapseln über dem Rumpf */
const SHOULDER: Limb = { a: v3(0.026, 1.4535, -0.01), b: v3(0.107, 1.4355, -0.004), ra: 0.036, rb: 0.0365, k: 0.03 }, NECK: Limb = { a: v3(0, 1.44, -0.014), b: v3(0, 1.5, -0.016), ra: 0.052, rb: 0.0455, k: 0.03 };
const CAP = 1.405, HIGH = 0.06;
const soft = (a: number, b: number, k: number): number => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Abstand vom glatten Rumpf des Talars ohne Falten */
export function trunk(p: Vector3): number {
  const low = Math.min(p.y, CAP), turn = Math.atan2(p.x, p.z), r = oval(turn, wide(low), p.z > 0 ? front(low) : back(low)), rise = Math.max(0, p.y - CAP) / HIGH, q = Math.hypot(Math.hypot(p.x, p.z) / r, rise), side = v3(Math.abs(p.x), p.y, p.z);
  return soft(soft((q - 1) * 0.075, limbDistance(SHOULDER, side), SHOULDER.k), limbDistance(NECK, side), NECK.k);
}
/** Zieht einen Punkt auf den Rumpf, `lift` Meter davor */
export function onTrunk(guide: Vector3, lift = 0): Vector3 {
  const p = guide.clone();
  for (let i = 0; i < 7; i++) p.addScaledVector(slopeOf(trunk, p, 0.0008), -(trunk(p) - lift) * 0.9);
  return p;
}
export const outward = (p: Vector3): Vector3 => slopeOf(trunk, p, 0.0008);

/** Vordere Kante, `v` 0 an der Schulter neben dem Hals, 1 am Gürtel. Der Ausschnitt schließt sich nach unten. */
const EDGE_Y = keyed([[0, 1.4895], [0.08, 1.4795], [0.16, 1.459], [0.26, 1.423], [1, 1.158]]), EDGE_X = keyed([[1.15, 0.0165], [1.2, 0.0205], [1.3, 0.0255], [1.4, 0.0295], [1.44, 0.0335], [1.465, 0.0395], [1.48, 0.0445], [1.4895, 0.0465]]), EDGE_Z = keyed([[0, -0.012], [0.08, 0.014], [0.16, 0.047], [0.26, 0.07], [1, 0.08]]);
export const edgeAt = (v: number): Vector3 => onTrunk(v3(EDGE_X(EDGE_Y(v)), EDGE_Y(v), EDGE_Z(v)));
export const TIP = v3(0.1105, 1.4715, -0.005), PIT = v3(0.0985, 1.367, -0.003);
/** Armloch: 0 vorn, 0,25 Schulterpunkt, 0,5 hinten, 0,75 Achsel */
export function armhole(t: number): Vector3 {
  const a = t * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = s > 0 ? mix(1.418, TIP.y, s) : mix(1.418, PIT.y, -s), z = c > 0 ? 0.0405 * c - 0.003 : 0.0435 * c - 0.003;
  return v3(mix(PIT.x, TIP.x, 0.5 + 0.5 * s) - 0.0055 * Math.abs(c) ** 1.5, y, z * (1 - 0.08 * smooth(0, 0.7, -s)));
}

/** Rücken einer Rohrfalte bei ganzen Zahlen, dazwischen ein enges Tal. −0,6 bis 0,4 */
export const pipe = (t: number): number => Math.sqrt(Math.cos(Math.PI * t) ** 2 + 0.012) ** 0.72 - 0.6;
/** Nummer der Falte an der Stelle `x` zwischen den Rücken `knots`, dazwischen gleitend */
export function fallAt(x: number, knots: readonly number[]): number {
  const last = knots.length - 1;
  let i = knots.findIndex((k) => k > x) - 1;
  if (i === -2) i = last - 1;
  i = clamp(i, 0, last - 1);
  return i + (x - knots[i]!) / (knots[i + 1]! - knots[i]!);
}
/** Naht: schmale Rille mit weichem Wulst daneben. `d` Abstand in Metern */
export const groove = (d: number): number => -0.0013 * Math.exp(-((d / 0.0016) ** 2)) + 0.0006 * Math.exp(-(((Math.abs(d) - 0.0042) / 0.0024) ** 2));
/** Linke Hälfte aus der rechten, von außen gesehen läuft u weiter nach rechts */
export const mirrored = (at: Surface): Surface => (u, v) => { const p = at(1 - u, v); return p.setX(-p.x); };
/** Falten im Rumpf: vorn zwei neben dem Besatz, hinten drei unter der Passe. Der Gürtel zieht sie zusammen. */
const FRONT_TOP = [0.026, 0.062, 0.096], FRONT_LOW = [0.022, 0.054, 0.088], BACK_TOP = [0, 0.046, 0.09], BACK_LOW = [0, 0.042, 0.083];
/** Passe: die Naht quer über den Rücken */
export const yokeAt = (x: number): number => 1.424 - 0.35 * x * x;
export function bodiceFolds(p: Vector3): number {
  const x = Math.abs(p.x), down = clamp((1.44 - p.y) / 0.27), rear = p.z < 0, knots = (rear ? BACK_TOP : FRONT_TOP).map((k, i) => mix(k, (rear ? BACK_LOW : FRONT_LOW)[i]!, down)), t = fallAt(x, knots);
  const from = rear ? smooth(yokeAt(x) - 0.002, yokeAt(x) - 0.055, p.y) : smooth(1.43, 1.3, p.y) * smooth(1.75, 1.2, t), side = smooth(0.094, 0.078, x), deep = rear ? 0.0062 : 0.0052;
  const yoke = rear ? groove(p.y - yokeAt(x)) * smooth(0.099, 0.09, x) : 0;
  return yoke + from * side * deep * mix(1, 0.62, smooth(1.23, 1.18, p.y)) * (pipe(t) + 0.1);
}
/**
 * So viel folgt die Vorderbahn über dem Oberschenkel dem Bein, `deg` Grad von vorn. Sonst wiche sie beim Schritt nur zur Seite, und das
 * Knie stünde hindurch.
 */
export const overThigh = (deg: number, y: number): number => 0.55 * smooth(82, 44, deg) * smooth(1.12, 0.98, y) * smooth(0.57, 0.86, y);
