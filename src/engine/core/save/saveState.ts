// Spielstand aus dem Spielzustand (FA-E-21, Asset-Vertrag: Zustand). Gespeichert wird nur im Ruhezustand: kein Skript
// läuft, kein Dialog, kein Buch, kein Brett und kein Zeitspiel ist offen, keine Zwischensequenz und kein Epilog läuft, die Spielfigur steht und keine Aktion ist vorgemerkt. Flüchtiges (Sprechtext,
// Nebenfiguren-Posen, Animationen, „beendet“) gehört nicht ins Format.
import type { SavedState } from "../schema/state.ts";
import type { GameState } from "../runtime/state.ts";

/**
 * true im Ruhezustand. `busy` ist `runtime.busy` (ein Effekt wartet oder Effekte stehen an, FA-E-17), `pending` sagt,
 * ob eine Aktion auf dem Anlaufweg vorgemerkt ist (`approach.pending`, FA-E-06).
 */
export function atRest(busy: boolean, state: Pick<GameState, "dialog" | "book" | "board" | "epilog" | "timing" | "cutscenes" | "player">, pending = false): boolean {
  const open = state.dialog ?? state.book ?? state.board ?? state.epilog ?? state.timing;
  return !busy && !pending && open === undefined && state.cutscenes.length === 0 && state.player.path.length === 0;
}

/** Zustandsformat des Spielstands. Inventar in Inventar-Reihenfolge (Einfügereihenfolge), Flags sortiert. */
export function toSavedState(state: Pick<GameState, "room" | "player" | "flags" | "inventory">): SavedState {
  const { x, y, facing } = state.player;
  return {
    schemaVersion: 1,
    room: state.room,
    player: { x, y, facing },
    inventory: [...state.inventory].map(([item, count]) => ({ item, count })),
    flags: [...state.flags].sort(),
  };
}
