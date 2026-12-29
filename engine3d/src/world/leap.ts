// Ohne Tür springt alles, was zwischen zwei Räumen sonst überblendet, mit dem Bild: Bildstimmung, Lichtbahnen, Licht auf Türen
// und Figuren. Dasselbe gilt, wenn nach einer übersprungenen Sequenz alles am Ziel steht. Wer so etwas rechnet, zählt im Bild des Wechsels einfach viel mehr Zeit.
import type { EventBus } from "@engine/core/runtime/events.ts";
import type { SceneEvents } from "./context.ts";

/** Länger als jede Überblendung (Stimmung 1,2 s, Messpunkte 0,6 s, Lichtbahnen 0,5 s, Kontaktschatten 0,3 s) */
export const SKIP_SEC = 2;

/** `take` nennt einmal nach jedem solchen Sprung die Sekunden, die zu überspringen sind, sonst 0. */
export function createLeap(events: Pick<EventBus<SceneEvents>, "on">): { take(): number; dispose(): void } {
  let sec = 0;
  const offs = [events.on("transit", ({ phase, passage }) => { if (passage && phase === "threshold") sec = SKIP_SEC; }), events.on("caughtUp", () => { sec = SKIP_SEC; })];
  return { take() { const now = sec; sec = 0; return now; }, dispose() { for (const off of offs) off(); } };
}
