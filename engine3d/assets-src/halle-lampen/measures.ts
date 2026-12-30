// Orte der Flammen in der Halle in Metern, raumlokal. Dieselben Zahlen stehen als Lampen in `lights.json`, ein Test vergleicht sie.
import type { V3 } from "../kit/solid.ts";

/** Öllampe neben der Kellertür, an der linken Wand (x = 0) */
export const DOOR_LAMP: V3 = [0.45, 2.5, 1.6];
/** Zwei Leuchter an den Pfeilern der Rückwand */
export const SCONCES: readonly V3[] = [[4.6, 2.6, 0.62], [11.8, 2.6, 0.62]];
