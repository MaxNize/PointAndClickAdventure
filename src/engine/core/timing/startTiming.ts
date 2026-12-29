// Effekt `startTiming` (FA-E-63, FA-E-64): öffnet ein Zeitspiel und hält die Effektliste an, bis es zu ist und seine Folgen fertig sind.
// Die Befehle stehen in commands.ts, der Ablauf in session.ts.
import type { EffectContext, EffectOf, Outcome, SpawnRunner } from "../effects/types.ts";
import type { GameState } from "../runtime/state.ts";
import { timingSolvedFlag } from "../state/timings.ts";
import { createSession, type TimingSession } from "./session.ts";
import type { OpenTiming } from "./types.ts";

/** Nur das offene Spiel steht hier, die Befehle finden es über `GameState.timing`. */
const sessions = new WeakMap<OpenTiming, TimingSession>();
export const timingSessionOf = ({ timing }: Pick<GameState, "timing">): TimingSession | undefined => timing && sessions.get(timing);

/** Handler für `startTiming`. Ein geschafftes öffnet nicht mehr, die Liste läuft gleich weiter. */
export function startTiming(ctx: EffectContext, { timing }: EffectOf<"startTiming">, spawn: SpawnRunner): Outcome {
  const { state, events } = ctx, def = ctx.content.timings.get(timing)?.def;
  if (!def) return { error: { code: "effect.timing-missing", message: `Zeitspiel „${timing}“ gibt es nicht` } };
  if (state.timing) return { error: { code: "effect.timing-open", message: `Zeitspiel „${timing}“ öffnet nicht, „${state.timing.timing}“ ist noch offen` } };
  if (state.flags.has(timingSolvedFlag(timing))) return undefined;
  const sub = spawn(), session = createSession(ctx, def, sub);
  if (session.view.round < def.rounds.length) {
    sessions.set(session.view, session);
    state.timing = session.view;
    events.emit("timingOpened", { timing });
  }
  return {
    wait: {
      advance: (dtMs) => session.advance(dtMs),
      // Nur der laufende Satz endet, nie eine Runde. Ohne `finish` hält auch das Vorspulen einer Sequenz hier an.
      skip: (line) => sub.skip(line),
    },
  };
}
