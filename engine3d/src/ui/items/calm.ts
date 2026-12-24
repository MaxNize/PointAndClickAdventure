// Wann die Gegenstände hinter dem Titel übersetzen dürfen. Jedes Programm kann das Bild kurz anhalten, und wer gerade auf
// „Eintreten“ klickt, soll das nicht merken. In der Auffaltung sähe man jeden Halt.
import type { TitlePhase } from "../title/gate.ts";

/** So lange (ms) muss der Titel ruhig stehen. Wer gleich eintritt, hat dann schon geklickt. */
export const REST_MS = 3000;

/** `wanted`: Es liegt schon ein Gegenstand in der Tasche, dann zählt jede Sekunde. `moving`: Lio fährt durch eine Tür oder wartet davor, dann ist der Saal dringender. */
export function createCalm({ phase, wanted, moving, now = () => performance.now() }: { phase(): TitlePhase; wanted(): boolean; moving(): boolean; now?(): number }): () => boolean {
  let seen: TitlePhase | undefined, since = 0;
  return () => {
    const at = phase();
    if (at !== seen) { seen = at; since = now(); }
    if (at === "opening" || moving()) return false;
    return at === "gone" || wanted() || (at === "ready" && now() - since >= REST_MS);
  };
}
