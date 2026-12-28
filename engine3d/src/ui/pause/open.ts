// Ist das Pausenmenü offen und in welcher Ansicht? Eigener kleiner Speicher wie beim Grafikmenü: Auch der Titel öffnet damit die Liste zum
// Laden. Dazu die Regel für Esc: Es schließt zuerst, was offen ist, und öffnet erst danach die Pause (FA-E-59).
import type { RuntimeHost } from "../../app/runtimeHost.ts";
import type { View } from "./entries.ts";

const listeners = new Set<() => void>();
let view: View | undefined;

export const pauseMenu = {
  get view() { return view; },
  set(next: View | undefined) { if (next === view) return; view = next; for (const l of [...listeners]) l(); },
  subscribe(listener: () => void) { listeners.add(listener); return () => void listeners.delete(listener); },
};

/** Was vor der Pause dran ist: Fenster, Kontextmenü, Tafel für den Ton, Rezeptbuch und der Gegenstand in der Hand */
export const BEFORE_PAUSE = ["dialog[open]", ".context-menu", ".sound-panel", ".recipe-book", ".inventory__entry[data-held]"] as const;

type Scene = { /** Der Titel ist weg */ started: boolean; host: Pick<RuntimeHost, "held">; /** Steht so etwas gerade im Bild? */ shows(selector: string): boolean };
/** Hält schon jemand die Uhr an, etwa ein Weg durch die Tür oder der Vergleich, gehört ihm auch die Taste. */
export const mayPause = ({ started, host, shows }: Scene): boolean => started && !host.held && !BEFORE_PAUSE.some(shows);

type Key = Pick<KeyboardEvent, "key" | "repeat" | "ctrlKey" | "altKey" | "metaKey">;
/** Gehalten zählt Esc einmal, sonst ginge das Menü auf und gleich wieder zu. */
export const isPauseKey = (e: Key): boolean => e.key === "Escape" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey;

/**
 * Entschieden wird am Anfang des Wegs der Taste: Bis zu ihrem Ende hat das Offene sich schon geschlossen, und dieselbe Taste öffnete die Pause.
 * Geöffnet wird am Ende: Wer die Taste für sich nimmt, etwa eine Szene, die man durch Halten überspringt, hält sie vorher auf.
 */
export function listenForPause(page: Pick<Window, "addEventListener">, may: () => boolean, open: () => void, signal: AbortSignal): void {
  let free = false;
  page.addEventListener("keydown", (e) => { free = isPauseKey(e) && may(); }, { capture: true, signal });
  page.addEventListener("keydown", (e) => {
    if (!free || !isPauseKey(e) || e.defaultPrevented) return;
    free = false;
    // Das Fenster steht schon, bevor der Browser die Taste auswertet. Ohne das schlösse er es mit demselben Druck wieder.
    e.preventDefault();
    open();
  }, { signal });
}
