// Einstellung des Werkzeugs „Hilfslinien“ (FA-DEV-21, Architektur: Testraum): welche Hilfen über der Bühne liegen.
// Steht als `w.hilfslinien=["weg","drehpunkte"]` im Setup (URL). Ohne DOM, in Node testbar (hilfslinien.test.mjs).
import type { RuntimeError } from "../../../../../core/runtime/events.ts";

/** Schlüssel in `setup.tools` und URL-Abschnitt `w.hilfslinien` */
export const TOOL_ID = "hilfslinien";

/** Alle Hilfen in der Reihenfolge des Felds und der Einstellung */
export const GUIDES = ["flaeche", "weg", "fuss", "drehpunkte", "rahmen", "tiefe"] as const;
export type Guide = (typeof GUIDES)[number];

export const GUIDE_TITLES: Readonly<Record<Guide, string>> = {
  flaeche: "Begehbare Fläche",
  weg: "Weg",
  fuss: "Fußpunkt",
  drehpunkte: "Drehpunkte",
  rahmen: "Rahmen",
  tiefe: "Tiefe (fern, nah)",
};

export type ParsedGuides = { guides: ReadonlySet<Guide>; error?: RuntimeError };

const NONE: ParsedGuides = { guides: new Set() };
const isGuide = (v: unknown): v is Guide => typeof v === "string" && (GUIDES as readonly string[]).includes(v);

function parse(value: unknown): ParsedGuides {
  if (value === undefined) return NONE;
  if (Array.isArray(value) && value.every(isGuide) && new Set(value).size === value.length) return { guides: new Set(value) };
  const message = `Hilfslinien: w.${TOOL_ID}=${JSON.stringify(value)} ist ungültig, erwartet eine Liste ohne Doppelte aus ${GUIDES.join(", ")}. Es gilt: keine Hilfe.`;
  return { ...NONE, error: { code: "testraum.hilfslinien-invalid", message } };
}

let last: { value: unknown; parsed: ParsedGuides } | undefined;

/** Einstellung aus `setup.tools.hilfslinien`. Ungültig: keine Hilfe und `testraum.hilfslinien-invalid`. Je Wert gemerkt. */
export function readGuides(value: unknown): ParsedGuides {
  if (!last || last.value !== value) last = { value, parsed: parse(value) };
  return last.parsed;
}

/** Wert für `setTool` nach dem Umschalten einer Hilfe, `undefined` ohne Hilfe (die URL bleibt sauber). */
export function toggleGuide(current: ReadonlySet<Guide>, guide: Guide, on: boolean): Guide[] | undefined {
  const next = GUIDES.filter((g) => (g === guide ? on : current.has(g)));
  return next.length > 0 ? next : undefined;
}
