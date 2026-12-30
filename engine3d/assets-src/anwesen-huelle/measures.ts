// Maße des Salons in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Hülle, Vorhänge und Tests rechnen
// mit denselben Zahlen. Alles ist um x = 6 gespiegelt: Unheimlich ist in diesem Raum nur die Ordnung.
import type { V2 } from "../kit/solid.ts";

export const ROOM = { w: 12, d: 8, h: 5 } as const;
/** Boden, Decke und Seitenwände laufen über den Grundriss hinaus, erst dahinter steht die Vorderwand hinter der Kamera. */
export const FRONT = 9.5;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus */
export const SUNK = 0.08, LAP = 0.4;
/** Oberkante der Täfelung, darüber ist die Wand mit Samt bespannt */
export const DADO = 3.2;
/** Vier hohe schmale Fenster, hinter jedem Vorhang eines. Man sieht sie nur als blaue Ritze neben dem Stoff. */
export const WINDOW = { x: [1.65, 4.2, 7.8, 10.35], half: 0.49, sill: 0.24, top: 3.55, deep: 0.4, pane: -0.22 } as const;
/** Vorhänge vor den Fenstern. `shift` rückt den Stoff nach außen, bis die Ritze zur Raummitte aus der Standardkamera überall gleich breit ist. */
export const CURTAIN = { z: 0.25, half: 0.53, rail: 4.02, shift: [0, -0.06, 0.06, 0] } as const;
/** Teppich unter Tafel und Stühlen */
export const CARPET = { x: [2.2, 9.8], z: [2.2, 5.8], y: 0.014 } as const;
/** Öffnung in der Täfelung der linken Wand. Blatt und Beschlag sind ein eigenes Asset (`anwesen-tuer`). */
export const DOOR = { z: 6, half: 0.74, height: 2.68 } as const;

export const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
export const windows = (grow = 0): V2[][] => WINDOW.x.map((x) => box(x - WINDOW.half - grow, x + WINDOW.half + grow, WINDOW.sill - grow, WINDOW.top + grow));
