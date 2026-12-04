// Platzierte Gegenstände im Raum (FA-G-09, Asset-Vertrag: Raum, Platzierung Gegenstand). Nach dem Aufnehmen steht
// das Flag `item.<raum-id>.<gegenstand-id>.taken`. Solange es gesetzt ist, ist diese Platzierung nicht mehr im Raum,
// Platzierungen desselben Gegenstands in anderen Räumen bleiben.
import type { ItemPlacement } from "../schema/index.ts";
import { isVisible, type WorldState } from "./conditions.ts";

/** Flag, das die Engine beim Aufnehmen von `item` im Raum `room` setzt. */
export const takenFlag = (room: string, item: string) => `item.${room}.${item}.taken`;

/** Liegt die Platzierung im Raum `room` gerade sichtbar da: `visibleIf` erfüllt und noch nicht aufgenommen? */
export const isPlacedItemShown = (room: string, placement: Pick<ItemPlacement, "item" | "visibleIf">, state: WorldState) =>
  isVisible(placement.visibleIf, state) && !state.flags.has(takenFlag(room, placement.item));
