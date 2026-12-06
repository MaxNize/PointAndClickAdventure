// Prüfung eines Spielstands gegen den Inhalt (Asset-Vertrag: Zustand, Prüfungen). `save` prüft vor dem Schreiben
// (FA-E-21), damit ein Stand, den das Laden ablehnen würde, keinen guten überschreibt, z. B. im Fehlerraum eines
// ungültigen Raums. Das Laden (NF-V-03) prüft denselben Stand erneut, der Inhalt kann sich inzwischen geändert haben.
import type { ContentIndex } from "../content/load.ts";
import { isInWalkable } from "../geometry/polygon.ts";
import type { RuntimeError } from "../runtime/events.ts";
import type { SavedState } from "../schema/state.ts";

const error = (code: string, message: string): RuntimeError => ({ code, message });

/**
 * Der erste Verstoß, ohne Verstoß `undefined`: `state.ref-missing` (Raum fehlt oder ist ungültig, Gegenstand fehlt),
 * `state.quest-limit`, `state.player-outside-walkable`.
 */
export function checkSavedState(content: ContentIndex, s: SavedState): RuntimeError | undefined {
  const room = content.rooms.get(s.room);
  if (!room) return error("state.ref-missing", `Raum „${s.room}“ gibt es nicht oder er ist ungültig`);
  for (const { item, count } of s.inventory) {
    const def = content.items.get(item)?.def;
    if (!def) return error("state.ref-missing", `Gegenstand „${item}“ gibt es nicht`);
    if (def.maxCount !== undefined && count > def.maxCount)
      return error("state.quest-limit", `Gegenstand „${item}“: ${count} Exemplare, Höchstmenge ${def.maxCount}`);
  }
  if (!isInWalkable(room.def.walkable, [s.player.x, s.player.y]))
    return error("state.player-outside-walkable", `Spielfigur bei (${s.player.x}, ${s.player.y}) liegt außerhalb der begehbaren Fläche von „${s.room}“`);
  return undefined;
}
