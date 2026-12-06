// Sichtbarkeit der Raumteile (FA-E-23, Asset-Vertrag: Raum, `parts`). Ein Teil mit `visibleIf` ist nur sichtbar,
// solange seine Bedingung erfüllt ist. Teile ohne Eintrag in `parts` sind immer sichtbar. Raumanimationen (FA-E-24)
// laufen nur auf sichtbaren Teilen.
import type { Room } from "../schema/index.ts";
import { isVisible, type WorldState } from "../state/conditions.ts";

/** Sichtbarkeit je Teil mit Eintrag in `parts`. Teile ohne Eintrag fehlen, sie sind immer sichtbar. */
export function partVisibility(room: Pick<Room, "parts">, state: WorldState): Map<string, boolean> {
  const out = new Map<string, boolean>();
  for (const [name, part] of Object.entries(room.parts ?? {})) out.set(name, isVisible(part.visibleIf, state));
  return out;
}

/**
 * Raumanimationen, die bei `state` laufen (FA-E-24), als Index in `animations`: die, deren Teil sichtbar ist. Je Teil
 * läuft höchstens eine, die erste in `animations`, weil zwei Animationen dasselbe `transform` schreiben würden.
 */
export function runningAnimations(room: Pick<Room, "parts" | "animations">, state: WorldState): number[] {
  const visible = partVisibility(room, state);
  const seen = new Set<string>();
  const out: number[] = [];
  (room.animations ?? []).forEach((a, i) => {
    if (!seen.has(a.part) && (visible.get(a.part) ?? true)) out.push(i);
    seen.add(a.part);
  });
  return out;
}

/** Teile, deren Sichtbarkeit sich von `before` zu `after` geändert hat, mit der neuen Sichtbarkeit. */
export function partChanges(before: ReadonlyMap<string, boolean>, after: ReadonlyMap<string, boolean>) {
  return [...after].filter(([name, visible]) => before.get(name) !== visible).map(([part, visible]) => ({ part, visible }));
}
