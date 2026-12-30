// Geräusche, die ein Drive während einer Sequenz angeschaltet hat, etwa ein Tor, das rollt. Wird sie übersprungen, steht das Tor mit
// dem Schnitt schon offen, dann blendet auch sein Rollen aus. Was davor begann, klingt aus wie immer, auch eine Glocke.
import type { EventBus } from "@engine/core/runtime/events.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import type { SceneEvents } from "../../world/context.ts";
import type { Voice } from "./mixer.ts";

/** So weich wie das Ende einer Schleife (s) */
export const HUSH_SEC = 0.6;

export function createOneShots({ state, events: core }: Pick<Runtime, "state" | "events">, events: Pick<EventBus<SceneEvents>, "on">) {
  /** `now`: seit Beginn der laufenden Sequenz. `held`: die der übersprungenen, denn im selben Zug kann schon die nächste beginnen. */
  let now: Voice[] = [], held: Voice[] = [];
  const offs = [
    // Eine Sequenz in einer Sequenz gehört zur äußeren.
    core.on("cutsceneStarted", () => { if (state.cutscenes.length === 1) now = []; }),
    core.on("cutsceneEnded", ({ skipped }) => { if (skipped) held = now; }),
    core.on("gameEnded", () => { held = now; }), // das Ende der Sequenz meldet der Kern dann nicht mehr
    events.on("caughtUp", () => { for (const voice of held.splice(0)) voice.stop(HUSH_SEC); }),
  ];
  return {
    /** Merkt sich ein Geräusch, das gerade begonnen hat. */
    add(voice: Voice | undefined) { if (voice && state.cutscenes.length) now.push(voice); },
    dispose() { for (const off of offs) off(); },
  };
}

/**
 * Ruft das Geräusch, das wie die Sequenz heißt. Beginnt sie mit dem Betreten, ist noch der alte Raum zu sehen und das Spiel steht: Dann
 * kommt es, sobald der neue da ist, zugleich mit der Uhr der Sequenz. `late` sagt das, damit es mit ihr endet, wenn man sie überspringt.
 */
export function createArrivals({ state, events: core }: Pick<Runtime, "state" | "events">, events: Pick<EventBus<SceneEvents>, "on">, shown: () => string, call: (cutscene: string, late: boolean) => void) {
  let waiting: { room: string; cutscene: string } | undefined;
  const offs = [
    core.on("cutsceneStarted", ({ cutscene }) => { if (state.room === shown()) call(cutscene, false); else waiting = { room: state.room, cutscene }; }),
    core.on("cutsceneEnded", () => { waiting = undefined; }),
    events.on("transit", ({ phase, to }) => { if (phase !== "end" || to !== waiting?.room) return; const { cutscene } = waiting; waiting = undefined; call(cutscene, true); }),
  ];
  return () => { for (const off of offs) off(); };
}
