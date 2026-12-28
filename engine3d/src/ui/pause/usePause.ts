// Zustand des offenen Pausenmenüs: welche Ansicht, welcher Platz, was gerade geschah. Gezeichnet wird in PauseMenu.tsx.
import { useMemo, useState, useSyncExternalStore } from "react";
import { OWN, type OwnSlot } from "../../app/saving/slots.ts";
import type { Shelf, Stand } from "../../app/saving/shelf.ts";
import { backOf, entriesOf, type Act, type Entry, type View } from "./entries.ts";
import { pauseMenu } from "./open.ts";

const isOwn = (stand: Stand): stand is Stand & { slot: OwnSlot } => (OWN as readonly string[]).includes(stand.slot);
const LEAVE = "Dein Spiel ist nicht ganz gesichert. Trotzdem zum Hauptmenü?";

export function usePause(shelf: Shelf | undefined, started: () => boolean) {
  const view = useSyncExternalStore(pauseMenu.subscribe, () => pauseMenu.view) ?? "pause";
  /** `target`: Punkt oder Platz, der den Fokus bekommt. `writes` zählt mit, damit die Liste nach dem Speichern neu liest. */
  const [now, setNow] = useState<{ said: string; target?: string | undefined; slot?: OwnSlot | undefined; writes: number }>({ said: "", writes: 0 });
  // Neu gelesen wird beim Wechsel der Ansicht und nach dem Speichern, nicht bei jedem Zeichnen.
  const stands = useMemo(() => { void view; void now.writes; return shelf?.list() ?? []; }, [shelf, view, now.writes]);
  const go = (next: View | undefined, target?: string) => { setNow({ ...now, said: "", target }); pauseMenu.set(next); };
  const back = () => go(backOf(view, started()), view === "ersetzen" ? now.slot : view === "verlassen" ? "hauptmenue" : view);

  function write(slot: OwnSlot) {
    const error = shelf?.keep(slot);
    if (error) console.warn(`${error.code}: ${error.message}`);
    setNow({ said: error?.message ?? `Auf Platz ${slot} gespeichert.`, target: slot, slot, writes: now.writes + 1 });
    pauseMenu.set("speichern");
  }
  /** Ein Stand in der Liste. Ein belegter Platz fragt vorher nach, auch wenn dieses Spiel ihn nicht lesen kann oder ein anderer Tab ihn gerade erst belegt hat. */
  function pick(stand: Stand) {
    if (view === "laden") { shelf?.load(stand.slot); return; }
    if (!isOwn(stand)) return;
    if (!shelf?.taken(stand.slot)) { write(stand.slot); return; }
    setNow({ ...now, said: "", target: undefined, slot: stand.slot });
    pauseMenu.set("ersetzen");
  }
  const acts: Partial<Record<Act, () => void>> = {
    weiter: () => pauseMenu.set(undefined), zurueck: back, gehen: () => shelf?.leave(),
    ueberschreiben() { if (now.slot) write(now.slot); },
    hauptmenue() { if (shelf?.fate(true) === "lost") go("verlassen"); else shelf?.leave(); },
  };
  function run({ act, why }: Entry) {
    if (why) return;
    const own = acts[act];
    if (own) own(); else go(act as View);
  }
  const ask = view === "ersetzen" ? `Platz ${now.slot} überschreiben?` : view === "verlassen" ? LEAVE : undefined;
  return { view, ask, back, run, pick, said: now.said, target: now.target, entries: entriesOf(view, { saves: shelf !== undefined, blocked: shelf?.blocked() }), stands: view === "speichern" ? stands.filter(isOwn) : stands };
}
