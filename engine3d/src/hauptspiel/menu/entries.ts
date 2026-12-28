// Die Punkte des Menüs je Ansicht. Reihenfolge ist Leserichtung.
import type { SavedOffer } from "../../world/gameExtras.ts";
import type { Word } from "../brand/Wordmark.tsx";
import type { View } from "./types.ts";

/** `beginnen`: das Tor öffnen. `weiter`: mit dem Stand. `frisch`: von vorn, obwohl ein Stand da ist (`SavedOffer.fresh`) */
export type Act = "beginnen" | "weiter" | "frisch" | "grafik" | "laden" | View;
export type Entry = { act: Act; word: Word; label: string; hint?: string; testid?: string };
/** Was es anzubieten gibt. `chosen`: „Neues Spiel“ ist schon bestätigt, `failed`: Der Start ist gescheitert, `sound`: Der Ton lässt sich stellen, `load`: Es gibt weitere Stände */
export type Offer = { saved?: SavedOffer | undefined; chosen?: boolean | undefined; failed?: boolean; sound?: boolean; load?: boolean; credits?: boolean };

const BACK: Entry = { act: "start", word: "ZURÜCK", label: "Zurück", testid: "menu-back" };
const NEW = { word: "NEUES SPIEL", label: "Neues Spiel", testid: "title-enter" } as const;
const LOAD: Entry = { act: "laden", word: "LADEN", label: "Laden", testid: "title-load" };
const MORE: Entry = { act: "einstellungen", word: "EINSTELLUNGEN", label: "Einstellungen", testid: "title-settings" };
const CREW: Entry = { act: "mitwirkende", word: "MITWIRKENDE", label: "Mitwirkende" };

/** Der Weg ins Spiel. Wer zurückkommt, will weiterspielen: „Fortsetzen“ steht vorn. Lädt der Stand nicht, bleibt nur das neue Spiel, ohne Rückfrage. */
function waysIn({ saved, chosen, failed }: Offer): readonly Entry[] {
  if (saved && "problem" in saved) return [{ ...NEW, act: "frisch" }];
  if (failed) return saved ? [{ ...NEW, act: "neu" }] : [];
  if (saved) return [{ act: "weiter", word: "FORTSETZEN", label: "Fortsetzen", testid: "title-resume", hint: [saved.chapter, saved.place].filter(Boolean).join(", ") }, { ...NEW, act: "neu" }];
  return chosen ? [{ act: "beginnen", word: "BEGINNEN", label: "Beginnen", testid: NEW.testid }] : [{ ...NEW, act: "beginnen" }];
}
/** Was neben dem Weg ins Spiel steht */
const furtherOf = ({ load, credits }: Offer): readonly Entry[] => [...(load ? [LOAD] : []), MORE, ...(credits ? [CREW] : [])];
export function entriesOf(view: View, offer: Offer): readonly Entry[] {
  // „Abbrechen“ steht vorn und hat den Fokus: Zweimal Eingabe soll nichts ersetzen.
  if (view === "neu") return [{ act: "start", word: "ABBRECHEN", label: "Abbrechen", testid: "fresh-cancel" }, { act: "frisch", word: "NEU BEGINNEN", label: "Neu beginnen", testid: "fresh-confirm" }];
  if (view === "einstellungen") return [{ act: "grafik", word: "GRAFIK", label: "Grafik", testid: "title-graphics" }, ...(offer.sound ? [{ act: "ton", word: "TON", label: "Ton", testid: "title-sound" } as const] : []), BACK];
  if (view === "ton") return [{ ...BACK, act: "einstellungen" }];
  if (view === "mitwirkende") return [BACK];
  const ways = waysIn(offer);
  return offer.failed || offer.chosen && !offer.saved ? ways : [...ways, ...furtherOf(offer)];
}
/** Wohin Esc führt, `undefined` auf der ersten Ansicht */
export const backOf = (view: View): View | undefined => (view === "start" ? undefined : view === "ton" ? "einstellungen" : "start");
/** Der Punkt, bei dem die Auswahl beginnt */
export const firstOf = (entries: readonly Entry[], from?: Act): number => Math.max(0, entries.findIndex((e) => e.act === from));
/** Wo die Auswahl in der nächsten Ansicht steht: vorwärts auf dem ersten Punkt, zurück auf dem, durch den man hineinging */
export const landing = (next: View, from: View, entries: readonly Entry[]): number => (backOf(from) === next ? firstOf(entries, from) : 0);
/** Was eine Taste tut: eine Ansicht zurück, zu einem Punkt oder ihn wählen */
export type Answer = { back: View } | { to: number } | { run: number } | undefined;
/** `lost`: Der Fokus liegt nicht im Menü, etwa nach einem Klick ins Leere. Dann wählt die Eingabetaste den Punkt, der im Licht steht. Beim Ton gehören die Pfeile dem Regler. */
export function answerTo(key: string, { view, at, count, lost }: { view: View; at: number; count: number; lost: boolean }): Answer {
  const back = backOf(view), to = view === "ton" ? undefined : stepOf(key, at, count);
  if (key === "Escape" && back) return { back };
  if (to !== undefined) return { to };
  return lost && (key === "Enter" || key === " ") ? { run: at } : undefined;
}
/** Nächster Punkt für eine Taste, am Rand geht es vorn weiter. `undefined`: Die Taste gehört nicht dem Menü. */
export function stepOf(key: string, at: number, count: number): number | undefined {
  const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[key];
  if (way) return (at + way + count) % count;
  return { Home: 0, End: count - 1 }[key];
}
