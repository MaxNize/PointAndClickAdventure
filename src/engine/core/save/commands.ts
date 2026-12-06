// Befehle `save` (FA-E-21) und `load` (NF-V-03, Engine-Konzept: Befehle und Ereignisse). `save` schreibt den
// Spielstand im Zustandsformat als JSON-Text in den Port `SaveStore`, `load` liest, prüft und übernimmt ihn. Beide prüfen
// den Ruhezustand selbst: `runCommand` lehnt sie nicht mit `command.busy` ab und verwirft keine vorgemerkte Aktion, ein
// abgelehnter Versuch lässt den Hinlaufweg also weiterlaufen.
import type { ContentIndex } from "../content/load.ts";
import type { EngineEvents, EventBus, RuntimeError } from "../runtime/events.ts";
import type { GameState } from "../runtime/state.ts";
import { applySavedState, checkSavedState, parseSavedState } from "./loadState.ts";
import { atRest, toSavedState } from "./saveState.ts";
import type { SaveStore } from "./saveStore.ts";

export type SaveCommandContext = {
  state: GameState;
  /** `runtime.busy` */
  busy: boolean;
  saveStore: SaveStore;
};

export type LoadCommandContext = SaveCommandContext & { content: ContentIndex; events: EventBus<EngineEvents> };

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
