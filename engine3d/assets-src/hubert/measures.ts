// Maße aus dem SVG. Hubert ist 1,97 m groß, von der Mütze (Zeile 112) bis zur Sohle (Zeile 798).
// Alles hier steht in SVG-Einheiten: `Y(270)` ist die Höhe zur Zeile 270, `u(19)` eine Länge von 19 Einheiten.
import type { Kit, V3 } from "../kit/index.ts";
import type { Measures, Rig, Weights } from "../kit/rig.ts";
import type { Section } from "../kit/shapes.ts";
import type { Vector3 } from "three";

const UNIT = 0.002872, RAD = Math.PI / 180;
export const u = (length: number): number => length * UNIT;
export const Y = (row: number): number => (798 - row) * UNIT;
/** Punkt aus Einheiten: x von der Mitte nach rechts, Zeile, z nach vorn. */
export const at = (x: number, row: number, z: number): V3 => [u(x), Y(row), u(z)];
export const rowOf = (y: number): number => 798 - y / UNIT;
export const SIDES = [["l", -1], ["r", 1]] as const;
export const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export const MEASURES: Measures = {
  hips: Y(530), knee: 0.4, ankle: 0.095, spine: Y(478), chest: Y(372), neck: Y(250), head: Y(230), jaw: at(0, 203, 14),
  leg: u(24), collar: u(30), shoulder: u(76), shoulderHeight: Y(270), shoulderZ: -0.012,
  elbow: 0.335, wrist: 0.643, spread: 12, bend: 12, toe: 0.13, toeHeight: 0.034,
};

/** Rumpf im Kittel: Zeile, halbe Breite, Tiefe vorn und hinten. Der Bauch steht am weitesten auf Zeile 432 vor. */
const TRUNK: readonly (readonly [row: number, x: number, front: number, back: number])[] = [
  [224, 38, 33, 30], [238, 66, 50, 43], [262, 88, 67, 54], [300, 96, 81, 61], [345, 97, 93, 64], [390, 99, 102, 66], [432, 98, 106, 67], [470, 94, 104, 66], [505, 87, 94, 62], [526, 80, 80, 57], [552, 66, 60, 48],
];
export const sections = (): Section[] => TRUNK.map(([row, x, front, back]) => ({ y: Y(row), x: u(x), front: u(front), back: u(back), power: 2.3 }));

/** Kittelschoß unter dem Gürtel, vorn und hinten geschlitzt. */
export const SKIRT = { angles: [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5], rows: [522, 567, 611] };

export type Place = (angle: number, row: number, out?: number) => V3;
/** Ort auf dem Rumpf: Winkel um Y (0 = vorn, 90 = +X), Zeile, Abstand nach außen in Einheiten. */
export function onTrunk(kit: Kit): Place {
  const of = (k: 1 | 2 | 3) => kit.sdf.curve1(TRUNK.map((t) => [t[0], t[k]])), x = of(1), front = of(2), back = of(3);
  return (angle, row, out = 0) => around(angle, x(row), front(row), back(row), row, out);
}
export function around(angle: number, x: number, front: number, back: number, row: number, out: number): V3 {
  const s = Math.sin(angle * RAD), c = Math.cos(angle * RAD), n = 2.3, r = 1 / ((Math.abs(s) / x) ** n + (Math.abs(c) / (c > 0 ? front : back)) ** n) ** (1 / n);
  return at(s * (r + out), row, c * (r + out));
}
/** Winkel, unter dem die Oberfläche auf dieser Zeile bei `x` liegt. `back`: auf der Rückseite. */
export function angleAt(place: Place, x: number, row: number, back = false): number {
  let low = 0, high = 90;
  for (let i = 0; i < 24; i++) { const mid = (low + high) / 2; if (place(back ? 180 - mid : mid, row)[0] < u(Math.abs(x))) low = mid; else high = mid; }
  return (back ? 180 - low : low) * (x < 0 ? -1 : 1);
}

/** Gewichte am Rumpf. Der Bauch hängt zum Teil an seiner eigenen Kette und federt bei jedem Schritt nach. */
export const trunkSkin = (rig: Rig) => (p: Vector3): Weights => {
  const row = rowOf(p.y), belly = 0.8 * smooth(u(24), u(94), p.z) * smooth(318, 420, row) * (1 - smooth(470, 528, row)), out: Weights = {};
  for (const [bone, w] of Object.entries(rig.weigh("spine", p))) out[bone] = w * (1 - belly);
  if (belly > 0) out.belly_0_0 = belly;
  return out;
};
