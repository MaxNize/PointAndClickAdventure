// Überspringen im Spiel: In einer Zwischensequenz beendet ein kurzer Druck nur den laufenden Satz, erst Gedrückthalten überspringt sie
// (bindHold.ts). Sätze in Gesprächen enden wie immer mit einem Klick.
import { inCutscene } from "@engine/core/effects/cutscene/cutscene.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { HoldUse } from "./bindHold.ts";

export function sequenceHold(host: Pick<RuntimeHost, "runtime" | "held">): HoldUse {
  const { runtime } = host;
  // Während der Türfahrt steht die Uhr, dann beschleunigt der Klick die Fahrt.
  const owns = () => !host.held && !runtime.state.ended && inCutscene(runtime.state);
  return {
    owns,
    // Wartet ein Gespräch in der Sequenz auf eine Antwort, kommt auch `skip` nicht daran vorbei.
    now: () => (owns() && !runtime.state.dialog?.options.length ? runtime.state.cutscenes[0] : undefined),
    tap() {
      if (!runtime.state.speech) return false;
      runtime.dispatch({ type: "skip", line: true });
      return true;
    },
    skip() { runtime.dispatch({ type: "skip" }); },
  };
}

/** Klick, Rechtsklick oder Taste auf einen Sprechtext. In einer Sequenz zählt allein `sequenceHold`. */
export function endSpeech(runtime: Runtime): void {
  if (!inCutscene(runtime.state)) runtime.dispatch({ type: "skip" });
}
