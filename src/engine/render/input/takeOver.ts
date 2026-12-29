// Danach gehört das Bild dem Spiel: Menüs, der Gegenstand in der Hand, „Ansehen“ und das Rezeptbuch schließen sich. `roomEntered` kommt
// auch beim Laden, `epilogStep` bei jedem Bild.
import type { Runtime } from "../../core/runtime/runtime.ts";

const TAKES_OVER = ["roomEntered", "gameEnded", "dialogOpened", "cutsceneStarted", "bookOpened", "boardOpened", "timingOpened", "epilogStep"] as const;

/** Ruft `close`, sobald das Spiel das Bild übernimmt. Rückgabe: abmelden */
export function onTakeOver({ events }: Pick<Runtime, "events">, close: () => void): () => void {
  const offs = TAKES_OVER.map((type) => events.on(type, close));
  return () => offs.forEach((off) => off());
}
