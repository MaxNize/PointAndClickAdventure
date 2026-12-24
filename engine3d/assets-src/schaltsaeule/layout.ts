// Maße des Hauptschalters, ohne three. Lage im Raum: x 1330, y 100 (Einheiten), also 50 cm vor der Rückwand.
import type { V2, V3 } from "../kit/solid.ts";

/** Schaltkasten: Mitte y, Maße, Rückseite und Schieferfläche in z. */
export const CASE = { y: 1.22, w: 0.46, h: 0.96, back: -0.12, front: 0.06, slate: 0.005 } as const;
/** Messer: Drehpunkt, Abstand der beiden Klingen von der Mitte, Lage der Kontaktfedern und des Griffs auf dem Messer. */
export const KNIFE = { pivot: [0, 1.17, 0.042], x: 0.075, jaw: 0.2, blade: 0.25, grip: 0.315 } as const;
/** Grad: In Ruhe hängt das Messer um `rest` nach vorn, eingeschaltet steht es senkrecht in den Federn. */
export const REST = 30;
export const THROW = 180 - REST;
/** Die Klinge ist 34 mm breit, die Federn fassen sie ab diesem Winkel vor der Endlage. */
export const TOUCH = 12;
/** Lichtbogen: springt kurz vor der Berührung über und reißt danach ab (Sekunden ab dem Umlegen). */
export const ARC = { from: 0.2, to: 0.42, length: 0.5 } as const;

/** Kabel vom Pult, von dessen Verschraubung (Raum x 1168, y 110, 50 cm hoch) unter den Kasten. */
export const FROM_CONSOLE: V2[] = [[-0.79, 0.5], [-0.69, 0.475], [-0.52, 0.37], [-0.33, 0.35], [-0.2, 0.47], [-0.165, 0.62], [-0.165, 0.75]];
/** Zuleitung vom Deckenrohr (Raum y 42, Unterkante 3,55 m) und Leitung an der Wand zum Schacht (linke Kante Raum x 1428). */
export const FROM_CEILING: V3[] = [[-0.11, 1.69, -0.04], [-0.11, 1.98, -0.04], [-0.11, 2.12, -0.29], [-0.11, 3.57, -0.29]];
export const TO_SHAFT: V3[] = [[0.16, 0.95, -0.11], [0.16, 0.95, -0.468], [0.505, 0.95, -0.468]];
