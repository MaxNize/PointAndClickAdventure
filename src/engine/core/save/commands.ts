// Befehl `save` (FA-E-21, Engine-Konzept: Befehle und Ereignisse). Schreibt den Spielstand im Zustandsformat als
// JSON-Text in den Port `SaveStore`. Er prüft den Ruhezustand selbst: `runCommand` lehnt ihn nicht mit `command.busy`
// ab und verwirft keine vorgemerkte Aktion, ein abgelehnter Versuch lässt den Hinlaufweg also weiterlaufen.
import type { RuntimeError } from "../runtime/events.ts";
import type { GameState } from "../runtime/state.ts";
import { atRest, toSavedState } from "./saveState.ts";
import type { SaveStore } from "./saveStore.ts";

export type SaveCommandContext = {
  state: GameState;
  /** `runtime.busy` */
  busy: boolean;
  saveStore: SaveStore;
};

export type SaveResult = { ok: true } | { ok: false; error: RuntimeError };

const fail = (code: string, message: string): SaveResult => ({ ok: false, error: { code, message } });

/**
 * Außerhalb des Ruhezustands `save.busy`, wirft der Speicher `save.failed`. In beiden Fällen bleibt der alte
 * Spielstand unverändert.
 */
export function save({ state, busy, saveStore }: SaveCommandContext): SaveResult {
  if (!atRest(busy, state))
    return fail("save.busy", "Speichern geht nur im Ruhezustand: kein Dialog, keine Zwischensequenz, kein Skript, die Figur steht");
  const text = JSON.stringify(toSavedState(state));
  try {
    saveStore.write(text);
  } catch (e) {
    return fail("save.failed", `Spielstand nicht geschrieben: ${e instanceof Error ? e.message : String(e)}`);
  }
  return { ok: true };
}
