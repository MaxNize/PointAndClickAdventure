// Maße der Tore: Alles sitzt auf einer Achse. Aus der Standardkamera liegen Tor, Ring und Incendium ineinander, drei Kreise um eine Mitte.
// Meter im Raum: x nach rechts, y nach oben, z zum Betrachter. Die Torwand steht bei z 0, draußen ist z negativ.
import type { V2, V3 } from "../kit/index.ts";

/** Hof: Breite und Tiefe */
export const YARD = { w: 14, d: 10 } as const;
/** Mauerkrone: niedrig neben dem Tor, damit überall Himmel darüber steht. Über dem Tor trägt sie die Inschrift und ist höher, `from` und `to` in x. */
export const CROWN = { low: 4.5, high: 5.42, from: 4.62, to: 9.38, cap: 0.15 } as const;
/** Höhe der Mauer an der Stelle x, ohne Deckplatte */
export const crownAt = (x: number): number => (x > CROWN.from && x < CROWN.to ? CROWN.high : CROWN.low);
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
/** Rundes Fenster in der Mitte des Rads */
export const OCULUS = 0.42;
/** Blindes Rund links daneben, so groß wie das Tor. Davor steht das Rad, wenn es offen ist. */
export const BLIND = { x: 2.44, deep: 0.12 } as const;
/** Rinne im Boden, von Wand zu Wand: Hier läuft das Rad. `deep` reicht bis unter seinen Rand. */
export const GUTTER = { back: 0.2, front: 0.56, deep: 0.64 } as const;
/** Gefrorene Pfützen im Pflaster: Mitte x und z, halbe Breite und Tiefe. Einzelne kleine Stellen, kein Spiegel. */
export const PUDDLES: readonly (readonly [number, number, number, number])[] = [[5.75, 4.5, 0.42, 0.3], [8.15, 5.7, 0.55, 0.34], [5.1, 7.9, 0.4, 0.24], [9.6, 3.15, 0.34, 0.24]];
/** Pfeiler rechts, an ihm sinkt das Gegengewicht */
export const PIER = { x: 12.4, w: 0.9, deep: 0.5 } as const;

/** Punkt der gemalten Ferne auf der Ebene z: Aus der Standardkamera liegt er immer an derselben Stelle. */
export const onto = ([u, v]: V2, z: number): V3 => { const s = (EYE[2] - z) / FAR; return [AXIS + u * s, GATE.y + v * s, z]; };
