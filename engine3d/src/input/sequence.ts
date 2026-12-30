// Überspringen im Spiel: In einer Zwischensequenz beendet ein kurzer Druck nur den laufenden Satz, erst Gedrückthalten überspringt sie
// (bindHold.ts). Läuft dazu eine Szene aus szenen.json, blendet er den Satz nur aus: Kamera und Figuren folgen dort festen Zeiten und
// sprängen, wenn die Sequenz früher endet. Sätze in Gesprächen außerhalb einer Sequenz enden wie immer mit einem Klick. In einem Epilog
// (FA-E-79) geht ein kurzer Druck ein Bild weiter, Gedrückthalten ans Ende.
import { inCutscene } from "@engine/core/effects/cutscene/cutscene.ts";
import type { OpenEpilog } from "@engine/core/epilogs/epilog.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import type { SpeechLine } from "@engine/core/speech/speech.ts";
import type { WorldContext } from "../world/context.ts";
import type { HoldUse } from "./bindHold.ts";
import type { Dismissed } from "./dismissed.ts";

type Context = { host: Pick<WorldContext["host"], "runtime" | "held">; stage: Pick<WorldContext["stage"], "worlds"> };

/** Gehört zu einer laufenden Sequenz oder ihrem Gespräch eine Szene? Jede hat Einstellungen (`shots`) mit festen Zeiten. */
function inScene({ host: { runtime: { state } }, stage }: Context): boolean {
  const scenes = stage.worlds.get(state.room)?.scenes ?? {}, { dialog } = state;
  return state.cutscenes.some((id) => scenes[id]?.on === "cutscene") || (dialog !== undefined && scenes[dialog.dialog]?.on === "dialog");
}

export function sequenceHold(ctx: Context, dismissed: Dismissed): HoldUse {
  const { host } = ctx, { runtime } = host;
  /** Satz, der beim Drücken zu sehen war. Endet er vor dem Loslassen, bleibt der nächste stehen, den hat noch niemand gelesen. */
  let pressed: SpeechLine | undefined, /** Bild, das beim Drücken zu sehen war */ seen: OpenEpilog | undefined;
  // Während der Türfahrt steht die Uhr, dann beschleunigt der Klick die Fahrt.
  const owns = () => !host.held && !runtime.state.ended && (inCutscene(runtime.state) || runtime.state.epilog !== undefined);
  return {
    owns,
    // Wartet ein Gespräch in der Sequenz auf eine Antwort, kommt auch `skip` nicht daran vorbei.
    now: () => (owns() && !runtime.state.dialog?.options.length ? (runtime.state.cutscenes[0] ?? runtime.state.epilog?.epilog) : undefined),
    press() { pressed = runtime.state.speech; seen = runtime.state.epilog; },
    tap() {
      if (seen) {
        if (runtime.state.epilog === seen) runtime.dispatch({ type: "skip", line: true });
        return true;
      }
      if (!pressed || dismissed.has(pressed)) return false;
      if (runtime.state.speech !== pressed) return true;
      if (inScene(ctx)) dismissed.hide(pressed);
      else runtime.dispatch({ type: "skip", line: true });
      return true;
    },
    skip() { runtime.dispatch({ type: "skip" }); },
  };
}

/** Klick, Rechtsklick oder Taste auf einen Sprechtext. In einer Sequenz zählt allein `sequenceHold`. */
export function endSpeech(runtime: Runtime): void {
  if (!inCutscene(runtime.state)) runtime.dispatch({ type: "skip" });
}
