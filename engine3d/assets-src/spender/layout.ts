// Maße des Spenders. Ursprung: Wandberührung Mitte, auf Bodenhöhe. Meter. Aus dem SVG: x = (sx − 250) · 6 mm,
// y = 0,66 + (650 − sy) · 6 mm. Die Physik braucht daraus GLOBE, LOOSE und CHUTE für die Physik.
import type { V2, V3 } from "../kit/index.ts";

/** Senkrechte Achse durch Kugel, Königswelle und Teller. */
export const AXIS_Z = 0.262;
export const GLOBE = { center: [0, 1.555, AXIS_Z] as V3, outer: 0.255, inner: 0.249, /** Boden innen, von der Mitte aus. */ floor: -0.205, /** Königswelle mitten durch die Kugel. */ rod: 0.013, neck: 0.13, top: 0.1 };
/** Zahnrad aus der Kugel, Achse Z, bei Größe 1. In der Kugel zwischen `scale[0]` und 1. */
export const LOOSE = { teeth: 10, outer: 0.0615, root: 0.0465, bore: 0.0175, width: 0.03, count: 54, scale: [0.92, 1] as V2 };
/** Muss mit `DRIVEN`, `BELT.z` in assets-src/wandzahnrad/layout.ts übereinstimmen (Test in spender.test.ts). */
export const PULLEY = { at: [0, 1.93, 0.115] as V3, r: 0.054 };
/** Kegelräder unter der Scheibe: Ritzel auf ihrer Welle, Königsrad auf der senkrechten. Spitze auf Höhe der Scheibe. */
export const BEVEL = { teeth: 12, mate: 18, module: 0.006, pressure: 25 };

/** Kurbel mit dreigängiger Schnecke, Schneckenrad mit 15 Zähnen, Teller mit fünf Taschen: eine Umdrehung, ein Zahnrad. */
export const WORM = { module: 0.012, radius: 0.036, length: 0.062, starts: 3 }, WHEEL_TEETH = 15, POCKETS = 5;
export const DISC = { y: 1.096, thick: 0.016, r: 0.183, pocketR: 0.0645, at: 0.1125, wheelY: 1.024 };
/** Weg eines Rads: Loch im Boden unter der linken Tasche, Rutsche, Schale. Mitte des Bodens der Rinne. */
export const CHUTE: V3[] = [[-DISC.at, 0.988, AXIS_Z - 0.03], [-DISC.at, 0.972, AXIS_Z + 0.03], [-0.082, 0.944, 0.345], [-0.03, 0.918, 0.405], [0, 0.898, 0.455], [0, 0.89, 0.482]];
export const BOWL = { y: 0.822, z: [0.42, 0.548] as V2, half: 0.142 };
/** Vorderwand und Höhen des Sockels, halbe Breite unten und oben. */
export const BASE = { y: [0.784, 1.24] as V2, half: [0.325, 0.24] as V2, back: 0.045, front: 0.476 };
export const halfAt = (y: number): number => BASE.half[0] + ((BASE.half[1] - BASE.half[0]) * (y - BASE.y[0])) / (BASE.y[1] - BASE.y[0]);
