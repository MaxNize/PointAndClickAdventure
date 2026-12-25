// content/recipes/<rezept-id>.json (Asset-Vertrag: Rezept, FA-G-01, FA-G-11, FA-G-15). Ob das Ergebnis herstellbar ist,
// Seiten und Ergebnisse eindeutig sind und niemand den Meilenstein löscht, prüft der Validator mit eigenen Codes
// (recipeChecks.ts). Die Längen halten eine Buchseite ohne Verkleinern lesbar.
import { z } from "zod";
import { flag, id, schemaVersion, text } from "./common.ts";

export const recipe = z.strictObject({
  schemaVersion,
  id,
  /** Überschrift der Buchseite */
  name: text.max(24),
  /** Erzeugter Gegenstand, `type: "alchemie"` */
  result: id,
  /** Meilenstein-Flag: Ist es gesetzt, steht das Rezept im Buch. */
  unlockedBy: flag,
  /** Zutaten nur zur Anzeige, sie werden nicht verbraucht (FA-G-06). */
  ingredients: z.array(text.max(28)).min(1).max(4),
  /** Wirkung in einem Satz (FA-G-15) */
  summary: text.max(80),
  /** Feste Seite im Buch, damit neue Rezepte die alten nicht verschieben. Obergrenze: ein Tippfehler ergäbe lauter leere Seiten */
  page: z.number().int().min(1).max(40),
  /** Randnotiz */
  note: text.max(60).optional(),
});

export type Recipe = z.infer<typeof recipe>;
