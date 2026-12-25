// Maße des Hausmeisters in der Bindehaltung: Rumpf, Arme und die Gewichte, nach denen die Kleidung mitgeht. Winkel zählen von vorn (0)
// zu seiner rechten Seite (+x). Gebaut wird immer die rechte Seite, `mirrored` macht daraus die linke.
import type { Vector3 } from "three";
import { clamp, keyed, smooth, v3, type Surface } from "../kit/figur/shape.ts";
import type { Skin } from "../kit/figur/weights.ts";

export type Bones = (name: string) => number;
export type Hold = readonly (readonly [bone: number, weight: number])[];
export const PI = Math.PI, SIDES = [1, -1] as const;
export type Turned = (typeof SIDES)[number];
/** Eine Fläche der rechten Seite auf die linke gespiegelt, von außen gesehen weiter von links nach rechts */
export const mirrored = (side: Turned, at: Surface): Surface => (side > 0 ? at : (u, v) => { const p = at(1 - u, v); return p.setX(-p.x); });

/** Höhe, halbe Breite, Tiefe vorn und hinten: die Weste von außen */
const TRUNK = [
  [1.015, 0.1125, 0.0875, 0.0815], [1.045, 0.1125, 0.0885, 0.0805], [1.07, 0.1075, 0.09, 0.0775], [1.095, 0.1, 0.0915, 0.0745], [1.12, 0.0945, 0.0918, 0.073], [1.145, 0.0915, 0.0908, 0.0725], [1.17, 0.0905, 0.0892, 0.0735], [1.195, 0.0915, 0.0876, 0.0757],
  [1.22, 0.0948, 0.0865, 0.0782], [1.245, 0.1, 0.085, 0.0802], [1.27, 0.1062, 0.0832, 0.0812], [1.295, 0.1085, 0.0798, 0.0802], [1.315, 0.1045, 0.0745, 0.0765], [1.333, 0.0915, 0.066, 0.0705], [1.348, 0.0735, 0.058, 0.0635], [1.36, 0.0575, 0.051, 0.056], [1.372, 0.0455, 0.0445, 0.049],
] as const;
const [wide, front, back] = [1, 2, 3].map((k) => keyed(TRUNK.map((r) => [r[0], r[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];
/** Querschnitt etwas kantiger als eine Ellipse */
const POWER = 2.3;
export const oval = (turn: number, a: number, f: number, b: number, power = POWER): number => { const s = Math.sin(turn), c = Math.cos(turn); return (Math.abs(s / a) ** power + Math.abs(c / (c > 0 ? f : b)) ** power) ** (-1 / power); };
export const trunkRadius = (turn: number, y: number): number => oval(turn, wide(y), front(y), back(y));
const skinAt = (turn: number, y: number): Vector3 => { const r = trunkRadius(turn, y); return v3(Math.sin(turn) * r, y, Math.cos(turn) * r); };
/** Nach außen gerichtete Normale einer Fläche über Winkel und Höhe */
export function outward(at: (turn: number, y: number) => Vector3, turn: number, y: number): Vector3 {
  const e = 0.004;
  return at(turn + e, y).sub(at(turn - e, y)).cross(at(turn, y - e / 4).sub(at(turn, y + e / 4))).normalize().negate();
}
/** Punkt auf dem Rumpf, `lift` Meter über der Weste */
export const trunk = (turn: number, y: number, lift = 0): Vector3 => (lift ? skinAt(turn, y).addScaledVector(outward(skinAt, turn, y), lift) : skinAt(turn, y));
/** Winkel der Stelle mit dem Abstand `x` von der Mitte, vorn oder hinten */
export function turnAt(x: number, y: number, behind = false): number {
  const s = clamp(Math.abs(x) / wide(y)), z = (behind ? back(y) : front(y)) * (1 - s ** POWER) ** (1 / POWER);
  return Math.sign(x || 1) * Math.atan2(Math.abs(x), behind ? -z : z);
}
/** Höhe, in der die Schulter den Abstand `r` von der Mitte hat */
export function restOn(turn: number, r: number): number {
  let lo = 1.295, hi = 1.372;
  for (let i = 0; i < 20; i++) { const y = (lo + hi) / 2; if (trunkRadius(turn, y) > r) lo = y; else hi = y; }
  return lo;
}

/** Gelenke des rechten Arms */
export const ARM = { shoulder: v3(0.0984, 1.288, 0), elbow: v3(0.1263, 1.1124, 0), wrist: v3(0.1455, 0.9105, 0.032) } as const;
const upper = ARM.elbow.clone().sub(ARM.shoulder), lower = ARM.wrist.clone().sub(ARM.elbow);
export const UPPER = upper.length(), LOWER = lower.length();
/** Mitte und Richtung des Arms, `s` Meter vom Ellbogen, zur Hand hin positiv. Der Ellbogen ist weich. */
export function armAt(s: number): { at: Vector3; along: Vector3; out: Vector3; fore: Vector3 } {
  const u = upper.clone().normalize(), l = lower.clone().normalize(), soft = 0.03, bend = clamp((s + soft) / (2 * soft)), along = u.clone().lerp(l, bend).normalize();
  const near = Math.abs(s) < soft ? ((s + soft) ** 2 / (4 * soft)) : Math.max(0, s), at = ARM.elbow.clone().addScaledVector(u, s - near).addScaledVector(l, near), out = v3(0, 0, 1).cross(along).normalize();
  if (out.x < 0) out.negate();
  return { at, along, out, fore: v3(0, 0, 1).addScaledVector(along, -along.z).normalize() };
}

/** Rumpf: Becken, Wirbelsäule, Brust, zur Achsel hin die Schulter */
export function trunkHold(bone: Bones, p: Vector3): [number, number][] {
  const low = smooth(1.05, 1.142, p.y), high = smooth(1.155, 1.262, p.y), arm = 0.46 * smooth(0.05, 0.108, Math.abs(p.x)) * smooth(1.235, 1.285, p.y), chest = low * high;
  return [[bone("hips"), 1 - low], [bone("spine"), low - chest], [bone("chest"), chest * (1 - arm)], [bone(p.x < 0 ? "shoulder_l" : "shoulder_r"), chest * arm]];
}
export const trunkSkin = (bone: Bones): Skin => (p) => trunkHold(bone, p);
export const blend = (a: Hold, b: Hold, t: number): [number, number][] => [...a.map(([j, w]) => [j, w * (1 - t)] as [number, number]), ...b.map(([j, w]) => [j, w * t] as [number, number])];
/** Arm hinter dem Ellbogen in Metern: Oberarm, dann Unterarm, zuletzt die Hand */
export const armHold = (bone: Bones, side: Turned, s: number): [number, number][] => { const n = side > 0 ? "r" : "l", low = smooth(-0.034, 0.034, s), hand = 0.5 * smooth(LOWER - 0.03, LOWER + 0.02, s); return [[bone(`upperarm_${n}`), 1 - low], [bone(`forearm_${n}`), low * (1 - hand)], [bone(`hand_${n}`), low * hand]]; };
