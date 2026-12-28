// Zustand des Menüs: Ansicht, gewählter Punkt und wo das Licht darüber steht. Gezeichnet wird in Menu.tsx und horizon/.
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { graphicsMenu } from "../../ui/grafik/open.ts";
import type { SoundStore, TitleProps } from "../../world/gameExtras.ts";
import { CREDITS, named } from "./credits.ts";
import { answerTo, entriesOf, landing, type Act, type Entry } from "./entries.ts";
import { SPAN, type View } from "./types.ts";

/** `resume`: statt `saved.resume()`, der Titel sieht dabei nach, ob die Seite neu lädt. `active`: Die Punkte lassen sich wählen */
type Props = Pick<TitleProps, "gate" | "saved" | "chosen" | "sound" | "load"> & { active: boolean; failed: boolean; resume(): void };
export type Menu = { view: View; entries: readonly Entry[]; at: number; /** Lage des Lichts auf der Linie */ x: number; row: RefObject<HTMLElement | null>; pick(at: number): void; run(entry: Entry): void };

/** Kürzel des Browsers und die Tasten eines offenen Fensters davor, etwa Grafik, gehören nicht dem Menü. */
const ours = (e: KeyboardEvent): boolean => !(e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) && !document.querySelector("dialog[open]");
const SILENT = { subscribe: () => () => {}, values: undefined };
export function useMenu({ gate, saved, chosen, active, failed, sound, load, resume }: Props): Menu {
  const [view, setView] = useState<View>("start"), [at, setAt] = useState(0), [spot, setSpot] = useState(0), row = useRef<HTMLElement>(null);
  const heard: Pick<SoundStore, "subscribe"> & { readonly values: SoundStore["values"] | undefined } = sound ?? SILENT, volume = useSyncExternalStore(heard.subscribe, () => heard.values)?.volume;
  const list = (of: View) => entriesOf(of, { saved, chosen, failed, sound: sound !== undefined, load: load !== undefined, credits: named(CREDITS).length > 0 }), entries = list(view);

  // Das Licht steht über dem gewählten Punkt, gemessen an der Breite des Namens (`SPAN` der Fläche).
  useEffect(() => {
    const button = row.current?.querySelectorAll("button")[at], area = row.current?.closest(".menu")?.getBoundingClientRect();
    if (!button || !area || !active) return;
    const box = button.getBoundingClientRect();
    setSpot((box.left + box.width / 2 - area.left - area.width / 2) / (area.width * SPAN));
    if (view !== "ton") button.focus({ preventScroll: true });
  }, [at, view, active]);

  const open = (next: View, from: View) => { setView(next); setAt(landing(next, from, list(next))); };
  const acts: Partial<Record<Act, () => void>> = {
    beginnen: () => gate.enter(), weiter() { resume(); gate.enter(); }, frisch: () => saved?.fresh(), grafik: () => graphicsMenu.set(true), laden: () => load?.(),
  };
  const run = ({ act }: Entry) => { const own = acts[act]; if (own) own(); else open(act as View, view); };
  // Am Fenster: Nach einem Klick ins Leere liegt der Fokus nicht mehr im Menü.
  useEffect(() => {
    if (!active) return;
    const press = (e: KeyboardEvent) => {
      const menu = row.current?.closest(".menu"), lost = !menu?.contains(document.activeElement), answer = ours(e) ? answerTo(e.key, { view, at, count: entries.length, lost }) : undefined;
      if (!answer) return;
      e.preventDefault();
      if ("back" in answer) open(answer.back, view);
      else if ("run" in answer) run(entries[answer.run]!);
      else { setAt(answer.to); row.current?.querySelectorAll("button")[answer.to]?.focus({ preventScroll: true }); }
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  });
  return { view, entries, at, row, pick: setAt, x: view === "ton" && volume !== undefined ? volume - 0.5 : spot, run };
}
