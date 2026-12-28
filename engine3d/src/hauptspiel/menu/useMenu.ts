// Zustand des Menüs: Ansicht, gewählter Punkt und wo das Licht darüber steht. Gezeichnet wird in Menu.tsx und horizon/.
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type RefObject } from "react";
import { graphicsMenu } from "../../ui/grafik/open.ts";
import type { SoundStore, TitleProps } from "../../world/gameExtras.ts";
import { CREDITS, named } from "./credits.ts";
import { backOf, entriesOf, firstOf, stepOf, type Act, type Entry } from "./entries.ts";
import { SPAN, type View } from "./types.ts";

/** `resume`: statt `saved.resume()`, der Titel sieht dabei nach, ob die Seite neu lädt. `active`: Die Punkte lassen sich wählen */
type Props = Pick<TitleProps, "gate" | "saved" | "chosen" | "sound"> & { active: boolean; failed: boolean; resume(): void };
export type Menu = { view: View; entries: readonly Entry[]; at: number; /** Lage des Lichts auf der Linie */ x: number; row: RefObject<HTMLElement | null>; pick(at: number): void; run(entry: Entry): void; onKey(e: KeyboardEvent): void };

const SILENT = { subscribe: () => () => {}, values: undefined };
export function useMenu({ gate, saved, chosen, active, failed, sound, resume }: Props): Menu {
  const [view, setView] = useState<View>("start"), [at, setAt] = useState(0), [spot, setSpot] = useState(0), row = useRef<HTMLElement>(null);
  const heard: Pick<SoundStore, "subscribe"> & { readonly values: SoundStore["values"] | undefined } = sound ?? SILENT, volume = useSyncExternalStore(heard.subscribe, () => heard.values)?.volume;
  const list = (of: View) => entriesOf(of, { saved, chosen, failed, sound: sound !== undefined, credits: named(CREDITS).length > 0 }), entries = list(view);

  // Das Licht steht über dem gewählten Punkt, gemessen an der Breite des Namens (`SPAN` der Fläche).
  useEffect(() => {
    const button = row.current?.querySelectorAll("button")[at], area = row.current?.closest(".menu")?.getBoundingClientRect();
    if (!button || !area || !active) return;
    const box = button.getBoundingClientRect();
    setSpot((box.left + box.width / 2 - area.left - area.width / 2) / (area.width * SPAN));
    if (view !== "ton") button.focus({ preventScroll: true });
  }, [at, view, active]);

  const open = (next: View, from: Act) => { setView(next); setAt(firstOf(list(next), from)); };
  const acts: Partial<Record<Act, () => void>> = {
    beginnen: () => gate.enter(), weiter() { resume(); gate.enter(); }, frisch: () => saved?.fresh(), grafik: () => graphicsMenu.set(true),
  };
  return {
    view, entries, at, row, pick: setAt, x: view === "ton" && volume !== undefined ? volume - 0.5 : spot,
    run({ act }) { const own = acts[act]; if (own) own(); else open(act as View, view); },
    onKey(e) {
      const back = backOf(view), next = view === "ton" ? undefined : stepOf(e.key, at, entries.length);
      if (!active) return;
      if (e.key === "Escape" && back) open(back, view);
      else if (next !== undefined) { e.preventDefault(); setAt(next); }
    },
  };
}
