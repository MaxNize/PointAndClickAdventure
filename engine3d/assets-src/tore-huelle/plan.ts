// Maße der Tore: Alles sitzt auf einer Achse. Aus der Standardkamera liegen Tor, Ring und Incendium ineinander, drei Kreise um eine Mitte.
// Meter im Raum: x nach rechts, y nach oben, z zum Betrachter. Die Torwand steht bei z 0, draußen ist z negativ.
import type { V2, V3 } from "../kit/index.ts";

/** Hof: Breite, Tiefe, Höhe der Mauern. Sie reichen auch in schmalen Fenstern über den Bildrand. */
export const YARD = { w: 14, d: 10, h: 10 } as const;
export const AXIS = 7;
/** Rundes Tor: Höhe der Mitte über dem Boden, Halbmesser, Dicke der Wand. Unten schneidet der Boden den Kreis an. */
export const GATE = { y: 1.75, r: 2.2, deep: 1.2 } as const;
/** Auge der Standardkamera. Es liegt auf der Achse des Tors. */
export const EYE: V3 = [AXIS, GATE.y, 18];
/** Die Ferne ist gemalt. Ihre Maße gelten auf einer Ebene so weit (m) vor dem Auge, gemessen ab der Achse. */
export const FAR = 45;
export const STONE = 3.4;
/** Ring aus Bogengängen: halbe Breite und Höhe seiner Oberkante, Höhe der Fassade. Seine Mitte ist die Mitte des Steins. */
export const RING = { a: 4.45, b: 0.8, tall: 1.7 } as const;
/** Terrasse vor dem Tor: Hier endet der Boden, dahinter fällt das Land ab. */
export const TERRACE = -9;
/** Runde Öffnung in der Mitte der beiden Flügel */
export const OCULUS = 0.42;

/** Punkt der gemalten Ferne auf der Ebene z: Aus der Standardkamera liegt er immer an derselben Stelle. */
export const onto = ([u, v]: V2, z: number): V3 => { const s = (EYE[2] - z) / FAR; return [AXIS + u * s, GATE.y + v * s, z]; };
