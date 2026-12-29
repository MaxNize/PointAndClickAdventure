// Verdeckter Tab (FA-E-65): Solange die Seite nicht zu sehen ist, liefert der Browser keine Bilder. Das erste Bild danach bringt die ganze
// Zeit auf einmal. Spielzeit wäre das nicht: Niemand konnte handeln. Ein Ruck in der sichtbaren Seite zählt dagegen ganz.

/** So viel (ms) bekommt das Spiel höchstens für das erste Bild nach einem verdeckten Tab. */
export const AFTER_HIDDEN_MS = 50;

export type Page = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
export type HiddenTab = {
  /** Spielzeit (ms) für ein Bild, `dtMs` ist die Zeit seit dem letzten. Je Bild einmal aufrufen. */
  limit(dtMs: number): number;
  stop(): void;
};

export function watchHiddenTab(page: Page): HiddenTab {
  const isHidden = () => page.visibilityState === "hidden";
  let wasHidden = isHidden();
  const onChange = () => { wasHidden ||= isHidden(); };
  page.addEventListener("visibilitychange", onChange);
  return {
    limit(dtMs) {
      if (!wasHidden) return dtMs;
      wasHidden = isHidden(); // Manche Browser zeichnen auch verdeckt noch einzelne Bilder. Erst das erste sichtbare beendet es.
      return Math.min(dtMs, AFTER_HIDDEN_MS);
    },
    stop: () => page.removeEventListener("visibilitychange", onChange),
  };
}
