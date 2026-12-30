// Größe, Ort und Rissverlauf des Felsstücks. Alles steht hier als Angabe, der Generator in rock.ts kennt keinen Raum.
import type { V2 } from "../kit/solid.ts";
import type { Crack } from "../platz-stein/cracks.ts";

/** Ein Stück des großen Steins. Gerechnet wird in Einheiten des Rissbilds, `scale` davon sind ein Meter: Je größer, desto feiner der Schnitt. */
export type Cut = {
  scale: number;
  /** Mitte im Raum: x, dazu z der Vorderseite dort */ x: number; z: number;
  /** halbe Breite, Unterkante und Oberkante (m) */ half: number; low: number; high: number;
  /** Wie weit die Flanken zurückweichen und wie weit er sich je Meter Höhe neigt (m) */ round: number; lean: number;
  /** Hier genügen grobe Maschen: außerhalb dieser halben Breite und über dieser Höhe (m) */ seen: V2;
  courses: readonly Crack[];
};
/** Jeder Bogen zeigt einen Riss, keine zwei laufen gleich. Punkte in Einheiten ab der Mitte. */
export const WATCH: Cut = {
  scale: 2, x: 8, z: -4.7, half: 12, low: -2.9, high: 10.5, round: 2, lean: 0.1, seen: [10.5, 5.5],
  courses: [
    { line: [[-6.4, -6], [-8, 0], [-4.6, 5], [-9, 11], [-4, 21]], low: 1, high: 0.7 },
    { line: [[-19, -6], [-14.6, 0.5], [-17.2, 6], [-12.5, 13], [-16, 21]], low: 0.5, high: 0.4 },
    { line: [[2.6, -6], [6.8, 0.6], [4, 5], [8.2, 11], [6, 21]], low: 0.42, high: 0.55 },
    { line: [[18, -6], [13.4, 1.4], [17, 7], [14, 14], [19, 21]], low: 0.72, high: 0.5 },
    { line: [[-7, 2.8], [-4.6, 0.4], [-3.4, -2.6]], low: 0.26, high: 0.08 },
    { line: [[14.8, 4], [18.6, 5], [21.4, 2.6]], low: 0.26, high: 0.08 },
    { line: [[5, 3.2], [1.6, 6.2], [0.2, 5]], low: 0.22, high: 0.08 },
    { line: [[-16, 3.4], [-19.6, 5.6], [-22.4, 4.4]], low: 0.22, high: 0.08 },
  ],
};
/** Graben zwischen Gang und Fels: Tiefe (m) und wo seine Sohle beginnt */
export const TRENCH = { deep: 2.5, floor: -1.6, edge: 0.05 } as const;
