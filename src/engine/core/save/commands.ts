// Befehle `save` (FA-E-21) und `load` (NF-V-03, Engine-Konzept: Befehle und Ereignisse). `save` schreibt den
// Spielstand im Zustandsformat als JSON-Text in den Port `SaveStore`, `load` liest, prüft und übernimmt ihn. Beide prüfen
// den Ruhezustand selbst: `runCommand` lehnt sie nicht mit `command.busy` ab und verwirft keine vorgemerkte Aktion, ein
// abgelehnter Versuch lässt den Hinlaufweg also weiterlaufen.
import type { ContentIndex } from "../content/load.ts";
import type { Approach } from "../interaction/approach.ts";
import type { EngineEvents, EventBus, RuntimeError } from "../runtime/events.ts";
import type { GameState } from "../runtime/state.ts";
import { checkSavedState } from "./checkState.ts";
import { applySavedState, parseSavedState } from "./loadState.ts";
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

export type LoadCommandContext = SaveCommandContext & { content: ContentIndex; events: EventBus<EngineEvents> };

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

/**
 * Außerhalb des Ruhezustands `load.busy`, ohne Spielstand `load.missing`, wirft der Speicher `load.failed`. Danach
 * prüft der Kern Text, Schema und Inhalt (`state.*`). Erst wenn alles stimmt, übernimmt er den Spielstand, sonst
 * bleibt der Zustand unverändert.
 */
export function load(ctx: LoadCommandContext): SaveResult {
  if (!atRest(ctx.busy, ctx.state))
    return fail("load.busy", "Laden geht nur im Ruhezustand: kein Dialog, keine Zwischensequenz, kein Skript, die Figur steht");
  let text: string | undefined;
  try {
    text = ctx.saveStore.read();
  } catch (e) {
    return fail("load.failed", `Spielstand nicht lesbar: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (text === undefined) return fail("load.missing", "Es gibt keinen gespeicherten Spielstand");
  const parsed = parseSavedState(text);
  if (!parsed.ok) return parsed;
  const error = checkSavedState(ctx.content, parsed.value);
  if (error) return { ok: false, error };
  applySavedState(ctx, parsed.value);
  return { ok: true };
}
