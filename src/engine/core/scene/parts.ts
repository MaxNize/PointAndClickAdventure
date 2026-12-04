// Sichtbarkeit der Raumteile (FA-E-23, Asset-Vertrag: Raum, `parts`). Ein Teil mit `visibleIf` ist nur sichtbar,
// solange seine Bedingung erfüllt ist. Teile ohne Eintrag in `parts` sind immer sichtbar.
import type { Room } from "../schema/index.ts";
import { isVisible, type WorldState } from "../state/conditions.ts";

/** Sichtbarkeit je Teil mit Eintrag in `parts`. Teile ohne Eintrag fehlen, sie sind immer sichtbar. */
export function partVisibility(room: Pick<Room, "parts">, state: WorldState): Map<string, boolean> {
  const out = new Map<string, boolean>();
  for (const [name, part] of Object.entries(room.parts ?? {})) out.set(name, isVisible(part.visibleIf, state));
  return out;
}

/** Teile, deren Sichtbarkeit sich von `before` zu `after` geändert hat, mit der neuen Sichtbarkeit. */
export function partChanges(before: ReadonlyMap<string, boolean>, after: ReadonlyMap<string, boolean>) {
  return [...after].filter(([name, visible]) => before.get(name) !== visible).map(([part, visible]) => ({ part, visible }));
}
