// Verbindet das Rezeptbuch mit dem Browser: Taste R, je Bild ein Blick, ob es sich öffnen darf, und die Breite des Fensters.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { createBookControl, type BookControl, type BookGate, type BookView } from "./bookControl.ts";

/** Darunter liegt nur eine Seite auf, sonst wäre die Schrift zu klein. */
export const NARROW = "(max-width: 1100px)";

/** Ein anderes Fenster ist offen. Das Kontextmenü gehört dazu: Es finge den ersten Klick im Buch ab. */
const COVERED = "dialog[open], .context-menu";

/** Taste R ohne Zusatztaste, nicht beim Schreiben. Strg+R lädt weiter die Seite neu. */
const isBookKey = (e: KeyboardEvent) =>
  e.key.toLowerCase() === "r" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !(e.target as Element | null)?.closest?.("input:not([type=range]), textarea, select");

export function useBookControl(runtime: Runtime, gate: Partial<BookGate>): [BookControl, BookView] {
  const { ready, hold } = gate;
  const control = useMemo(
    () => createBookControl(runtime, { ready: () => (ready?.() ?? true) && !document.querySelector(COVERED), ...(hold && { hold }) }),
    [runtime, ready, hold],
  );
  useEffect(() => {
    const disconnect = control.connect();
    let frame = requestAnimationFrame(function next() {
      control.check();
      frame = requestAnimationFrame(next);
    });
    const onKey = (e: KeyboardEvent) => { if (isBookKey(e)) control.toggle(); };
    window.addEventListener("keydown", onKey);
    const narrow = matchMedia(NARROW), fit = () => control.fit(narrow.matches ? 1 : 2);
    fit();
    narrow.addEventListener("change", fit);
    return () => {
      narrow.removeEventListener("change", fit);
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(frame);
      disconnect();
    };
  }, [control]);
  return [control, useSyncExternalStore(control.subscribe, control.getSnapshot)];
}
