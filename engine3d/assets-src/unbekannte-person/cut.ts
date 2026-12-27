// Zuschnitt des Mantels: ein durchgehender Schnitt von der Schulter bis zum Saum. Maße, Halsausschnitt, Armloch und Falten in der
// Bindehaltung. Daran halten sich Mantel, Ärmel, Kapuze und Abzeichen. Gerechnet wird die rechte Hälfte (+x), die linke ist gespiegelt.
import type { Vector3 } from "three";
import { limbDistance, slopeOf, type Limb } from "../kit/figur/field.ts";
import { clamp, keyed, mix, smooth, v3, type Surface } from "../kit/figur/shape.ts";

export const RAD = Math.PI / 180, HEM = 0.446;

/**
 * Halbe Breite, Tiefe vorn und hinten nach der Höhe. Die Bewegungen drehen den Schoß rundum um rund 8 Grad auf: Deshalb steht er in der
 * Bindehaltung fast gerade, und erst im Spiel öffnet sich der Mantel unter der angedeuteten Taille in einer ruhigen Linie.
 */
const wide = keyed([[HEM, 0.1185], [0.5, 0.1165], [0.6, 0.1125], [0.7, 0.108], [0.8, 0.1045], [0.9, 0.102], [0.98, 0.0995], [1.05, 0.094], [1.1, 0.089], [1.15, 0.0855], [1.2, 0.087], [1.24, 0.09], [1.3, 0.092]]);
const fore = keyed([[HEM, 0.0965], [0.5, 0.0945], [0.6, 0.0895], [0.7, 0.0845], [0.8, 0.0805], [0.9, 0.077], [1, 0.0735], [1.1, 0.0675], [1.15, 0.067], [1.2, 0.0705], [1.24, 0.0725], [1.3, 0.071]]);
const rear = keyed([[HEM, 0.1105], [0.5, 0.1075], [0.6, 0.1015], [0.7, 0.096], [0.8, 0.091], [0.9, 0.0865], [1, 0.081], [1.05, 0.0755], [1.1, 0.0695], [1.15, 0.0685], [1.2, 0.0715], [1.24, 0.072], [1.3, 0.069]]);
/** Halbmesser eines Ovals mit den Halbachsen `a` und `b`, etwas kastiger als eine Ellipse */
export const oval = (turn: number, a: number, b: number, power = 2.2): number => (Math.abs(Math.sin(turn) / a) ** power + Math.abs(Math.cos(turn) / b) ** power) ** (-1 / power);
/** Abstand der glatten Fläche von der Körpermitte */
export const girth = (turn: number, y: number): number => oval(turn, wide(y), Math.cos(turn) > 0 ? fore(y) : rear(y));

/** Schulter und Halsansatz als weiche Kapseln über dem Rumpf */
const SHOULDER: Limb = { a: v3(0.024, 1.3185, -0.008), b: v3(0.1015, 1.3, -0.003), ra: 0.0335, rb: 0.0335, k: 0.03 }, NECK: Limb = { a: v3(0, 1.3, -0.008), b: v3(0, 1.355, -0.008), ra: 0.047, rb: 0.0405, k: 0.03 };
const CAP = 1.272, HIGH = 0.056;
const soft = (a: number, b: number, k: number): number => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Abstand vom glatten Rumpf des Mantels ohne Falten */
export function trunk(p: Vector3): number {
  const low = Math.min(p.y, CAP), r = girth(Math.atan2(p.x, p.z), low), rise = Math.max(0, p.y - CAP) / HIGH, q = Math.hypot(Math.hypot(p.x, p.z) / r, rise), side = v3(Math.abs(p.x), p.y, p.z), body = (q - 1) * r;
  return p.y < 1.2 ? body : soft(soft(body, limbDistance(SHOULDER, side), SHOULDER.k), limbDistance(NECK, side), NECK.k);
}
/** Zieht einen Punkt auf den Rumpf, `lift` Meter davor */
export function onTrunk(guide: Vector3, lift = 0): Vector3 {
  const p = guide.clone();
  for (let i = 0; i < 7; i++) p.addScaledVector(slopeOf(trunk, p, 0.0008), -(trunk(p) - lift) * 0.9);
  return p;
}
export const outward = (p: Vector3): Vector3 => slopeOf(trunk, p, 0.0008);

export const TIP = v3(0.1035, 1.3335, -0.004), PIT = v3(0.0895, 1.2365, -0.002);
/** Halsausschnitt: Schulterpunkt neben dem Hals und vordere Mitte. Die Kapuze deckt ihn zu. */
export const NAPE = v3(0.0405, 1.349, -0.01), THROAT = v3(0, 1.3215, 0.04);
/** Armloch: 0 vorn, 0,25 Schulterpunkt, 0,5 hinten, 0,75 Achsel */
export function armhole(t: number): Vector3 {
  const a = t * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = mix(1.284, s > 0 ? TIP.y : PIT.y, Math.abs(s)), z = c * (c > 0 ? 0.0385 : 0.041) - 0.003;
  return v3(mix(PIT.x, TIP.x, 0.5 + 0.5 * s) - 0.0055 * Math.abs(c) ** 1.5, y, z * (1 - 0.08 * smooth(0, 0.7, -s)));
}

/** Rücken einer Rohrfalte bei ganzen Zahlen, dazwischen ein weiches Tal. −0,6 bis 0,4 */
export const pipe = (t: number): number => { const c = Math.cos(Math.PI * t) ** 2; return mix(Math.sqrt(c + 0.02) ** 0.8, c, 0.4) - 0.6; };
/** Nummer der Falte an der Stelle `x` zwischen den Rücken `knots`, dazwischen gleitend */
export function fallAt(x: number, knots: readonly number[]): number {
  const last = knots.length - 1, i = clamp(knots.findLastIndex((k) => k <= x), 0, last - 1);
  return i + (x - knots[i]!) / (knots[i + 1]! - knots[i]!);
}
/** Naht: schmale Rille mit weichem Wulst daneben. `d` Abstand in Metern */
export const groove = (d: number): number => -0.0011 * Math.exp(-((d / 0.0015) ** 2)) + 0.0005 * Math.exp(-(((Math.abs(d) - 0.004) / 0.0024) ** 2));
/** Linke Hälfte aus der rechten, von außen gesehen läuft u weiter nach rechts */
export const mirrored = (at: Surface): Surface => (u, v) => { const p = at(1 - u, v); return p.setX(-p.x); };

/** Welche Bahn vorn: `over` liegt außen (ihre rechte Seite), `under` darunter */
export type Side = "over" | "under";
/** Eigener Schwung je Seite */
export const PHASE: Readonly<Record<Side, number>> = { over: 0.4, under: 2.3 };
/**
 * Die langen Falten je Seite: Rücken in Grad von vorn, wie weit er bis zum Saum wandert, Stärke, Höhe, in der die Falte beginnt, und Höhe, ab
 * der sie ganz da ist. Jede hat ihre eigene Länge und Richtung: Gleich lange, gleichlaufende Falten sähen im Gegenlicht der Räume wie Streifen
 * aus. Die Mitte hinten (180) gehört beiden Seiten.
 */
type Fall = readonly [at: number, lean: number, weight: number, from: number, full: number];
const FALLS: Readonly<Record<Side, readonly Fall[]>> = {
  over: [[-34, 0, 0.5, 1.2, 1.1], [17, -8, 1.25, 1, 0.62], [52, 5, 0.95, 1.2, 1.1], [97, 0, 0.7, 0.95, 0.6], [139, 3, 1.2, 1.2, 1.1], [180, 0, 1.05, 1.2, 1.1]],
  under: [[-34, 0, 0.4, 0.8, 0.5], [22, 4, 0.8, 0.74, 0.5], [60, -6, 1, 1.05, 0.85], [104, -4, 0.8, 0.85, 0.55], [143, -4, 1, 1.1, 0.9], [180, 0, 1.05, 1.2, 1.1]],
};
const deep = keyed([[HEM, 0.0215], [0.55, 0.0185], [0.7, 0.0135], [0.85, 0.008], [0.96, 0.0042], [1.06, 0.0018], [1.16, 0.0003], [1.3, 0]]), behind = keyed([[0.9, 0], [1.02, 0.0026], [1.12, 0.0038], [1.2, 0.0034], [1.265, 0.0012], [1.29, 0]]);
/** Vorn beidseits der Kante hängt je eine Falte tiefer und beginnt schon an der Taille: Das Licht der Räume kommt von hinten oben, eine flache Falte verschwände dort im Dunkeln. */
const fuller = keyed([[HEM, 0.2], [0.7, 0.28], [0.85, 0.75], [0.96, 1.25], [1.06, 2], [1.16, 2], [1.3, 0]]);
/** Falten auf dem glatten Schnitt. `turn` Grad von vorn, 0 bis 180 (über die Mitte hinaus negativ) */
export function folds(turn: number, y: number, side: Side): number {
  const falls = FALLS[side], down = smooth(1.02, 0.5, y), slide = turn + 2.6 * Math.sin(y * 6.1 + PHASE[side]) * smooth(1.05, 0.7, y) * smooth(180, 150, turn), t = fallAt(slide, falls.map(([at, lean]) => at + lean * down)), k = clamp(Math.floor(t), 0, falls.length - 2), strength = ([, , weight, from, full]: Fall) => weight * smooth(from, full, y), strong = mix(strength(falls[k]!), strength(falls[k + 1]!), clamp(t - k));
  return (deep(y) * strong * (1 + fuller(y) * smooth(13, 28, turn) * smooth(80, 56, turn)) + behind(y) * smooth(104, 132, turn)) * (pipe(t) + 0.14);
}
/** So viel folgt die Vorderbahn über dem Oberschenkel dem Bein, Grad von vorn. Sonst wiche sie beim Schritt nur zur Seite, und das Knie stünde hindurch. */
export const overThigh = (turn: number, y: number): number => 0.8 * smooth(104, 56, turn) * smooth(1.0, 0.86, y) * mix(0.55, 1, smooth(0.45, 0.68, y));
