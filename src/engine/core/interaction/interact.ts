// Befehl `interact(target, verb)` (FA-E-06, Engine-Konzept: Befehle und Ereignisse, Kontextmenü): Die Spielfigur läuft
// zum `walkTo`-Punkt des Ziels, dreht sich und startet dann die Effekte des Verbs über den Effekt-Läufer (FA-E-17).
import type { ContentIndex } from "../content/load.ts";
import type { RuntimeError } from "../runtime/events.ts";
import type { GameState } from "../runtime/state.ts";
import type { Effect } from "../schema/index.ts";
import type { Approach } from "./approach.ts";
import { findTarget, type Verb } from "./targets.ts";

export type InteractContext = {
  content: ContentIndex;
  state: GameState;
  approach: Approach;
  /** Startet eine Effektliste wie `runtime.runEffects` */
  runEffects(effects: readonly Effect[]): void;
};

export type InteractResult = { ok: true } | { ok: false; error: RuntimeError };

const fail = (code: string, message: string): InteractResult => ({ ok: false, error: { code, message } });

/**
 * Prüft Ziel und Verb, lässt die Spielfigur hinlaufen und merkt die Effekte vor. Unbekanntes oder unsichtbares Ziel:
 * `command.target-unknown`. Verb ohne Eintrag am Ziel: `command.verb-unknown`. In beiden Fällen bleibt der Zustand,
 * die Figur läuft nicht los.
 */
export function interact(ctx: InteractContext, cmd: { target: string; verb: Verb }): InteractResult {
  const target = findTarget(ctx.content, ctx.state, cmd.target);
  if (!target) return fail("command.target-unknown", `Interaktionsziel „${cmd.target}“ gibt es in „${ctx.state.room}“ nicht oder es ist nicht sichtbar`);
  const effects = target.verbs[cmd.verb];
  if (!effects) return fail("command.verb-unknown", `„${target.name}“ hat kein Verb „${cmd.verb}“`);
  const { x, y } = target.walkTo;
  return ctx.approach.start({ to: [x, y], facing: target.facing }, () => ctx.runEffects(effects));
}
