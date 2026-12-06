// Befehl `save` (FA-E-21, Engine-Konzept: Befehle und Ereignisse). Schreibt den Spielstand im Zustandsformat als
// JSON-Text in den Port `SaveStore`. Er prüft den Ruhezustand selbst: `runCommand` lehnt ihn nicht mit `command.busy`
// ab und verwirft keine vorgemerkte Aktion, ein abgelehnter Versuch lässt den Hinlaufweg also weiterlaufen.
import type { ContentIndex } from "../content/load.ts";
import type { Approach } from "../interaction/approach.ts";
import type { RuntimeError } from "../runtime/events.ts";
import type { GameState } from "../runtime/state.ts";
import { checkSavedState } from "./checkState.ts";
import { atRest, toSavedState } from "./saveState.ts";
import type { SaveStore } from "./saveStore.ts";

export type SaveCommandContext = {
  content: ContentIndex;
  state: GameState;
  /** `runtime.busy` */
  busy: boolean;
  /** Eine vorgemerkte Aktion (Anlaufweg) gilt nicht als Ruhezustand. */
  approach: Pick<Approach, "pending">;
  saveStore: SaveStore;
};

export type SaveResult = { ok: true } | { ok: false; error: RuntimeError };

const fail = (code: string, message: string): SaveResult => ({ ok: false, error: { code, message } });

/**
 * Außerhalb des Ruhezustands `save.busy`. Würde das Laden den Stand ablehnen (`checkSavedState`, z. B. im Fehlerraum
 * eines ungültigen Raums), kommt dessen Code (`state.ref-missing` usw.). Wirft der Speicher, `save.failed`. In allen
 * Fällen bleibt der alte Spielstand unverändert.
 */
export function save({ content, state, busy, approach, saveStore }: SaveCommandContext): SaveResult {
  if (!atRest(busy, state, approach.pending))
    return fail("save.busy", "Speichern geht nur im Ruhezustand: kein Dialog, keine Zwischensequenz, kein Skript, die Figur steht");
  const saved = toSavedState(state);
  const invalid = checkSavedState(content, saved);
  if (invalid) return fail(invalid.code, `Speichern abgelehnt: ${invalid.message}`);
  const text = JSON.stringify(saved);
  try {
    saveStore.write(text);
  } catch (e) {
    return fail("save.failed", `Spielstand nicht geschrieben: ${e instanceof Error ? e.message : String(e)}`);
  }
  return { ok: true };
}
