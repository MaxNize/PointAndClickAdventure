// Die Punkte des Menüs je Ansicht. Reihenfolge ist Leserichtung.
import type { Word } from "../brand/Wordmark.tsx";
import type { Saved, View } from "./types.ts";

export type Act = "neu" | "weiter" | "grafik" | View;
export type Entry = { act: Act; word: Word; label: string; hint?: string; testid?: string };
const BACK: Entry = { act: "start", word: "ZURÜCK", label: "Zurück" };

/** „Fortsetzen“ gibt es nur mit einem Spielstand und steht dann vorn, denn wer zurückkommt, will weiterspielen. */
export function entriesOf(view: View, saved?: Saved): readonly Entry[] {
  if (view === "einstellungen") return [{ act: "grafik", word: "GRAFIK", label: "Grafik", testid: "title-graphics" }, { act: "ton", word: "TON", label: "Ton" }, BACK];
  if (view === "ton") return [{ ...BACK, act: "einstellungen" }];
  if (view === "mitwirkende") return [BACK];
  const more: Entry[] = saved ? [{ act: "weiter", word: "FORTSETZEN", label: "Fortsetzen", hint: `${saved.chapter}, ${saved.place}` }] : [];
  return [...more, { act: "neu", word: "NEUES SPIEL", label: "Neues Spiel", testid: "title-enter" }, { act: "einstellungen", word: "EINSTELLUNGEN", label: "Einstellungen" }, { act: "mitwirkende", word: "MITWIRKENDE", label: "Mitwirkende" }];
}
/** Der Punkt, bei dem die Auswahl beginnt */
export const firstOf = (entries: readonly Entry[], from?: Act): number => Math.max(0, entries.findIndex((e) => e.act === from));
/** Nächster Punkt für eine Taste, am Rand geht es vorn weiter. `undefined`: Die Taste gehört nicht dem Menü. */
export function stepOf(key: string, at: number, count: number): number | undefined {
  const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[key];
  if (way) return (at + way + count) % count;
  return { Home: 0, End: count - 1 }[key];
}
