// Anzeige des Werkzeugs „Hilfslinien“ (FA-DEV-21, Architektur: Testraum): Zeilen des Felds und was in ihnen steht.
// `value` (für `data-value`) trägt die ungerundete Zahl, `text` die gerundete deutsche Schreibweise. Ohne DOM, in Node
// testbar (hilfslinien.test.mjs).
import type { Facing } from "../../../../../core/schema/index.ts";
import type { View } from "../../../../../core/scene/view.ts";
import type { Readout } from "./werte.ts";

export const FIELDS = [
  { field: "akteur", label: "Akteur" },
  { field: "x", label: "x" },
  { field: "y", label: "y" },
  { field: "blick", label: "Blickrichtung" },
  { field: "ansicht", label: "Ansicht" },
  { field: "zustand", label: "Zustand" },
  { field: "animation", label: "Animation" },
  { field: "skala", label: "Tiefenskalierung" },
  { field: "tempo", label: "Tempo (Einheiten/s)" },
  { field: "durchlauf", label: "Laufanimation (s)" },
  { field: "strecke", label: "Strecke je Durchlauf" },
  { field: "strecke-figur", label: "… in Figurkoordinaten" },
] as const;
export type Field = (typeof FIELDS)[number]["field"];
export type Shown = { value: string; text: string };

const FACING: Record<Facing, string> = { left: "links", right: "rechts", front: "vorn", back: "hinten" };
const VIEW: Record<View, string> = { side: "Seite", front: "vorn", back: "hinten" };
const EMPTY: Shown = { value: "", text: "–" };

/** Zahl mit höchstens `digits` Nachkommastellen, Komma als Dezimalzeichen. */
export const formatNumber = (n: number, digits = 2): string =>
  n.toLocaleString("de-DE", { maximumFractionDigits: digits, useGrouping: false });

const num = (n: number | undefined, digits = 2): Shown => (n === undefined ? EMPTY : { value: String(n), text: formatNumber(n, digits) });
const word = (value: string | undefined, text = value): Shown => (value === undefined ? EMPTY : { value, text: text! });

function figureValues(f: Readout["figure"]) {
  return {
    ansicht: f ? word(f.view, VIEW[f.view] + (f.flipped ? ", gespiegelt" : "")) : EMPTY,
    tempo: num(f?.tempo, 1),
    durchlauf: num(f?.walk?.duration),
    strecke: num(f?.walk?.stride, 1),
    "strecke-figur": num(f?.walk?.strideFigure, 1),
  };
}

function actorValues(r: Readout, animation: string | undefined) {
  return {
    akteur: word(r.actor, `${r.actor} (${r.ref})`),
    blick: word(r.facing, FACING[r.facing]),
    zustand: word(r.activity),
    animation: word(animation ?? "", animation ?? "keine"),
  };
}

const NO_ACTOR = { akteur: word("", "kein Akteur auf der Bühne"), blick: EMPTY, zustand: EMPTY, animation: EMPTY };

/** Inhalt jeder Zeile. `animation` ist die laufende Animation der Darstellung (`data-animation`). */
export function shownValues(r: Readout | undefined, animation: string | undefined): Record<Field, Shown> {
  return {
    ...(r ? actorValues(r, animation) : NO_ACTOR),
    x: num(r?.x, 1),
    y: num(r?.y, 1),
    skala: num(r?.scale, 3),
    ...figureValues(r?.figure),
  };
}
