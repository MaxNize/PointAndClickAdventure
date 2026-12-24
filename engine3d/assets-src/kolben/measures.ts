// Maße aus dem SVG. Eine SVG-Einheit sind bei Kolben 0,2089 cm, die Sohle liegt auf y 797, die
// Mittelachse auf x 200. Alles hier steht in SVG-Einheiten: `Y(270)` ist die Höhe zur Zeile 270, `u(19)` eine Länge.
import type { V3 } from "../kit/index.ts";
import type { Measures } from "../kit/rig.ts";

const UNIT = 0.002089;
export const u = (length: number): number => length * UNIT;
export const Y = (row: number): number => (797 - row) * UNIT;
export const rowOf = (y: number): number => 797 - y / UNIT;
/** Punkt aus Einheiten: x von der Mitte nach rechts, Zeile, z nach vorn. */
export const at = (x: number, row: number, z: number): V3 => [u(x), Y(row), u(z)];

export const SIDES = [["l", -1], ["r", 1]] as const;
export const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Die Taille knickt am Gelenk `spine`: Beim Verbeugen bleiben Hüfte und Rock stehen. */
export const MEASURES: Measures = {
  hips: Y(530), knee: 0.29, ankle: 0.083, spine: Y(452), chest: Y(372), neck: Y(250), head: Y(230), jaw: at(0, 190, 14),
  leg: u(22), collar: u(22), shoulder: u(75), shoulderHeight: Y(270), shoulderZ: u(3),
  elbow: 0.212, wrist: 0.412, spread: -5, bend: 13, toe: 0.06, toeHeight: 0.014,
};
/** Mitte der Handfläche gegen das Handgelenk. Hier sitzen Griff und Requisiten. */
export const PALM: V3 = [0, -0.046, 0.008];
/** Schwungketten des Rocks: Winkel um Y (0 = vorn, 90 = +X) und Höhen der Gelenke. */
export const SKIRT = { angles: [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5], rows: [480, 552, 622, 690] };
/** Klemmbrett in Ruhe: Drehung um Y, Mitte gegen `prop_l`, Größe. Schräg, damit man es von vorn und von der Seite erkennt. */
export const BOARD = { yaw: -48, center: [0.0125, -0.092, -0.0125] as V3, width: 0.128, height: 0.176, thick: 0.0042 };
/** Bleistift im Dutt: stumpfes Ende und Spitze. */
export const PENCIL = { end: at(-48, 40, -62), tip: at(51, 98, 15), radius: 0.0086 };
