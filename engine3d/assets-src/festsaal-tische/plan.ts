// Maße der beiden Tafeln und vier Bänke im Festsaal, Meter im Raum. Was darauf steht, lässt die Namen frei (Test bei den Lampen).
import type { V3 } from "../kit/solid.ts";

/** Mitte beider Tafeln, Größe der Platte, Oberkante wie `TABLE.y` bei den Lampen */
export const BOARD = { x: [5.4, 10.6], z: 5.7, w: 0.9, d: 4.2, top: 0.775, thick: 0.062 } as const;
/** Bänke: Abstand von der Tischmitte, Sitzhöhe */
export const BENCH = { off: 0.76, w: 0.3, d: 4.1, seat: 0.465, thick: 0.05 } as const;
/** Plätze entlang der Tafel. Dort ist das Holz blank gesessen. */
export const SEATS = [3.9, 5.1, 6.3, 7.5] as const;
/** Teller zwischen den Plätzen, Halbmesser 8,5 cm. Der Becher steht daneben auf der Seite `cup`, 0 heißt ohne. */
export const PLATE_R = 0.085, CUP = 0.13;
export const PLATES: readonly { at: V3; cup: -1 | 0 | 1 }[] = [
  { at: [5.13, BOARD.top, 4.5], cup: -1 }, { at: [5.67, BOARD.top, 4.47], cup: 1 }, { at: [5.13, BOARD.top, 5.7], cup: 1 }, { at: [5.67, BOARD.top, 5.73], cup: 0 }, { at: [5.12, BOARD.top, 6.92], cup: 0 },
  { at: [10.33, BOARD.top, 4.52], cup: 1 }, { at: [10.87, BOARD.top, 4.5], cup: -1 }, { at: [10.33, BOARD.top, 5.68], cup: 0 }, { at: [10.87, BOARD.top, 5.7], cup: 1 }, { at: [10.87, BOARD.top, 6.9], cup: -1 },
];
