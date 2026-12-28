// Wer „Lesen“ mit der Tastatur wählt, steht nach dem Schließen wieder auf seinem Gegenstand (FA-E-78). Der Browser kann das nicht: Das
// Menü mit dem Fokus verschwindet im selben Bild, in dem das Buch aufgeht. Für „Ansehen“ tut es items/ItemView.tsx.
import type { RuntimeHost } from "../app/runtimeHost.ts";

type Page = Pick<Document, "activeElement" | "body" | "querySelector">;

/** `frame`: nächstes Bild. Erst dann ist das Buch aus dem Dokument, vorher nimmt nichts dahinter den Fokus an. */
export function bindBookFocus({ runtime, onCommand }: RuntimeHost, page: Page = document, frame: (then: () => void) => void = requestAnimationFrame): () => void {
  let from: string | undefined;
  const offs = [
    runtime.events.on("bookOpened", () => { from = undefined; }),
    // Kommt gleich nach `bookOpened`. Der Fokus liegt da noch auf dem Eintrag im Menü.
    onCommand((command, { ok }) => { if (ok && command.type === "read" && page.activeElement?.matches(":focus-visible")) from = command.item; }),
    runtime.events.on("bookClosed", () => {
      const item = from;
      from = undefined;
      if (item !== undefined) frame(() => { if (page.activeElement === page.body) page.querySelector<HTMLElement>(`[data-goal-item="${CSS.escape(item)}"]`)?.focus(); });
    }),
  ];
  return () => offs.forEach((off) => off());
}
