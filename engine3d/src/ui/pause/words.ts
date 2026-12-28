// Sätze und Zeiten rund um Spielstände, für das Pausenmenü und beide Titel.
import type { Fate } from "../../app/saving/shelf.ts";

const DAY = { day: "2-digit", month: "2-digit", year: "numeric" } as const, CLOCK = { hour: "2-digit", minute: "2-digit" } as const;

/** „Heute, 14:32“, „Gestern, 20:14“, sonst mit Datum. Leer, wenn der Stand keine brauchbare Zeit nennt */
export function whenOf(savedAt: string, now = new Date()): string {
  const at = new Date(savedAt);
  if (Number.isNaN(at.getTime())) return "";
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const day = at.toDateString() === now.toDateString() ? "Heute" : at.toDateString() === yesterday.toDateString() ? "Gestern" : at.toLocaleDateString("de-DE", DAY);
  return `${day}, ${at.toLocaleTimeString("de-DE", CLOCK)}`;
}
export function playedOf(ms: number): string {
  const minutes = Math.floor(ms / 60_000), hours = Math.floor(minutes / 60);
  if (minutes < 1) return "unter 1 Min. gespielt";
  return `${hours ? `${hours} Std. ` : ""}${minutes % 60} Min. gespielt`;
}

/** Rückfrage vor einem neuen Spiel. Ein sehr kurzes Spiel hebt niemand auf (SHORT_GAME_MS in app/saving/slots.ts), das sagt sie dann auch. */
export const askFresh = (isShort: boolean): string => `Neu beginnen? ${isShort ? "Dein jetziger Stand ist noch kurz und wird dabei ersetzt." : "Dein jetziger Stand bleibt als „Vorheriges Spiel“ liegen."}`;
const FATES: Record<Fate, string> = {
  kept: "Lädst du einen anderen Stand, bleibt dein jetziger als „Vorheriges Spiel“ liegen.",
  short: "Lädst du einen anderen Stand, ersetzt er deinen jetzigen. Der ist noch kurz und bleibt nicht liegen.",
  lost: "Dein jetziges Spiel ist nicht ganz gesichert. Was fehlt, geht beim Laden verloren.",
};
export const fateText = (fate: Fate | undefined): string => (fate ? FATES[fate] : "");
