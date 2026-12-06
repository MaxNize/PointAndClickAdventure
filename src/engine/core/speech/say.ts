// Effekt `say` (FA-E-18, Asset-Vertrag: Aktionen, Engine-Konzept: Zeitmodell). Zeigt einen Sprechtext und hält die
// Effektliste für die Sprechdauer an. Eine Uhr: Der Blocker zählt die Restdauer als Einziger herunter. Daraus folgen
// das Ende des Blockers, `state.speaking` (Zustand `talk`, FA-E-12), `state.speech` und das Ereignis `sayEnded`.
import type { Blocker, EffectContext, EffectHandler } from "../effects/types.ts";
import { resolveSpeaker, speechDurationMs, textColorOf, type SpeechLine } from "./speech.ts";

/** Handler für `say`: Sprecher bestimmen, Dauer nach game.json, Sprechtext starten und bis zum Ende blockieren. */
export const sayEffect: EffectHandler<"say"> = (ctx, effect) => {
  const speaker = resolveSpeaker(ctx.content, ctx.state, effect.speaker);
  if ("error" in speaker) return speaker;
  const durationMs = speechDurationMs(effect.text, ctx.content.game?.text);
  const line: SpeechLine = { ...speaker, text: effect.text, durationMs, textColor: textColorOf(ctx.content, speaker.character) };
  return { wait: startSpeech(ctx, line) };
};

/**
 * Startet `line`: setzt `state.speech` und `state.speaking`, meldet `say`. Der Blocker zählt die Restdauer herunter
 * und schreibt sie bei jedem Schritt nach `state.speaking`. `advanceSpeaking` in `tick` zählt denselben Wert vorher
 * um dieselbe Zeit herunter und kommt so zum selben Ergebnis. Er beendet ihn also nie früher als der Blocker.
 * `skip` beendet sofort, der nächste Effekt bekommt dann die ganze übrige Zeit.
 */
export function startSpeech({ state, events }: Pick<EffectContext, "state" | "events">, line: SpeechLine): Blocker {
  let remaining = line.durationMs;
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    state.speaking.delete(line.actor);
    if (state.speech === line) state.speech = undefined;
    events.emit("sayEnded", { actor: line.actor });
  };
  state.speech = line;
  state.speaking.set(line.actor, remaining);
  events.emit("say", line);
  return {
    advance(dtMs) {
      if (ended) return dtMs;
      remaining -= dtMs;
      if (remaining > 0) {
        state.speaking.set(line.actor, remaining);
        return undefined;
      }
      end();
      return -remaining;
    },
    skip: end,
  };
}
