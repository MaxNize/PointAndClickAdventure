// Reine Logik der Drehpunkte in der Figuren-Vorschau (FA-DEV-10): Entwurf je Ansicht und Teil, Übernahme in den
// Dateiinhalt von character.json. Ohne DOM, damit node --test sie prüfen kann.
import type { View } from "../../core/scene/view.ts";
import type { Point } from "../../core/schema/common.ts";
import { DevContentError } from "../schreibweg/devContent.ts";

/** Geänderte Drehpunkte: Ansicht → Teil → [x, y] im Koordinatensystem des Elternelements des Teils. */
export type PivotDraft = Partial<Record<View, Record<string, Point>>>;

/** Neuer Entwurf mit dem Drehpunkt `p` für `part` in `view`. Der alte bleibt unverändert. */
export function setPivot(draft: PivotDraft, view: View, part: string, p: Point): PivotDraft {
  return { ...draft, [view]: { ...draft[view], [part]: p } };
}

export const draftSize = (draft: PivotDraft): number =>
  Object.values(draft).reduce((n, parts) => n + Object.keys(parts ?? {}).length, 0);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Setzt `pivots.<ansicht>.<teil>` für jeden Eintrag des Entwurfs im Dateiinhalt von character.json. Alle anderen
 * Schlüssel und ihre Reihenfolge bleiben, neue Teile kommen ans Ende ihrer Ansicht. Wirft `dev.character-invalid`,
 * wenn `raw` kein Objekt mit `pivots` ist.
 */
export function applyPivots(raw: unknown, draft: PivotDraft): Record<string, unknown> {
  if (!isObject(raw) || !isObject(raw.pivots))
    throw new DevContentError("dev.character-invalid", "character.json hat kein Objekt „pivots“, erst den Validator grün machen");
  const pivots: Record<string, unknown> = { ...raw.pivots };
  for (const [view, parts] of Object.entries(draft)) {
    const old = pivots[view];
    pivots[view] = { ...(isObject(old) ? old : {}), ...parts };
  }
  return { ...raw, pivots };
}
