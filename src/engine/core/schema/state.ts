// Zustandsformat (Asset-Vertrag: Lösungsweg und Zustand, Abschnitt „Zustand“). Ein Format für Spielstand (FA-E-21,
// NF-V-03), Testzustände (FA-DEV-01, FA-DEV-02) und Export (FA-DEV-03). Ob die IDs im Inhalt existieren, prüft der
// Kern beim Laden mit eigenen Codes (`state.ref-missing` usw.), nicht dieses Schema.
import { z } from "zod";
import { facing, flag, id, schemaVersion } from "./common.ts";

const unique = (values: readonly string[]) => new Set(values).size === values.length;

export const savedState = z.strictObject({
  schemaVersion,
  /** Raum-ID des aktuellen Raums */
  room: id,
  /** Fußpunkt der Spielfigur in viewBox-Einheiten und Blickrichtung. Der Weg gehört nicht dazu: gespeichert wird im Stand. */
  player: z.strictObject({ x: z.number(), y: z.number(), facing }),
  /** Inventar in Anzeigereihenfolge, je Gegenstand ein Eintrag mit Anzahl ≥ 1 */
  inventory: z
    .array(z.strictObject({ item: id, count: z.number().int().min(1) }))
    .refine((list) => unique(list.map((e) => e.item)), "Gegenstand doppelt im Inventar"),
  /** Gesetzte Flags */
  flags: z.array(flag).refine(unique, "Flag doppelt"),
});

export type SavedState = z.infer<typeof savedState>;
