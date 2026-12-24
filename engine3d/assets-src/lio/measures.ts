// Maße aus dem SVG. Eine SVG-Einheit sind 0,2246 cm, die Sohle liegt auf y 797, die Mittelachse auf x 200.
// Alles hier steht in SVG-Einheiten: `Y(270)` ist die Höhe zur Zeile 270, `u(19)` eine Länge von 19 Einheiten.
import type { V3 } from "../kit/index.ts";
import type { Measures } from "../kit/rig.ts";

const UNIT = 0.002246;
export const u = (length: number): number => length * UNIT;
export const Y = (row: number): number => (797 - row) * UNIT;
/** Punkt aus Einheiten: x von der Mitte nach rechts, Zeile, z nach vorn. */
export const at = (x: number, row: number, z: number): V3 => [u(x), Y(row), u(z)];

export const MEASURES: Measures = {
  hips: Y(530), knee: 0.312, ankle: 0.07, spine: Y(470), chest: Y(385), neck: Y(252), head: Y(230), jaw: at(0, 188, 14),
  leg: u(24), collar: u(24), shoulder: u(75), shoulderHeight: Y(270),
  elbow: 0.285, wrist: 0.535, spread: 4, bend: 9, toe: 0.062, toeHeight: 0.018,
};
/** Schwungketten des Mantels: Winkel um Y (0 = vorn, 90 = +X) und Höhen der Gelenke. */
export const COAT = { angles: [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5], rows: [432, 520, 606, 690] };
