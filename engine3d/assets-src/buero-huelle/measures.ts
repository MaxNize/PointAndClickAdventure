// Maße des Büros in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Links die Tür zum Gang, rechts das
// Fenster zum Hof. Hülle, Fenster, Tür, die Wand gegenüber und die Tests rechnen mit denselben Zahlen.
import type { V2 } from "../kit/solid.ts";

export const ROOM = { w: 6, d: 5, h: 3.4 } as const;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt */
export const SUNK = 0.08, LAP = 0.3;
/** Fenster in der rechten Wand. `deep`: tiefe Laibung, `frame`: so weit hinter der Wandfläche sitzen die Flügel */
export const WINDOW = { z: 3, half: 0.65, low: 0.95, top: 2.45, deep: 0.42, frame: 0.3 } as const;
/** Tür in der linken Wand. `gap`: So hoch ist der Spalt unter dem Blatt. Rahmen und Blatt bringt `buero-tuer` mit. */
export const DOOR = { z: 4, half: 0.55, height: 2.3, deep: 0.3, gap: 0.03 } as const;
/** Gangstück hinter der Tür. Es reicht nach hinten so weit, wie man von vorn durch die offene Tür sieht. */
export const HALL = { from: 0.9, to: 5.5, deep: 1.2, h: 2.62 } as const;
/** Getäfel: Oberkante, Felder und Stärke. Unter dem Fenster endet es an der Fensterbank. */
export const DADO = { top: 1.3, foot: 0.15, rail: 0.1, stile: 0.09, field: 0.56, proud: 0.034 } as const;
/** Balken von links nach rechts */
export const BEAM = { z: [0.62, 1.86, 3.1, 4.34], w: 0.2, h: 0.23 } as const;

export const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
