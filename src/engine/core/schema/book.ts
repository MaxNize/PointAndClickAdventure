// content/books/<buch-id>.json (Asset-Vertrag: Lesbares Buch, FA-E-78). Aufgeschlagen wird mit dem Effekt `openBook` oder aus
// dem Inventar (`book` in item.json). Ob es die Startseite gibt und jede Seitenzahl nur einmal vorkommt, prüft der Validator
// mit eigenen Codes (content/bookChecks.ts). Die Längen halten eine Buchseite ohne Verkleinern lesbar.
import { z } from "zod";
import { id, schemaVersion, text } from "./common.ts";

const label = text.max(6);

const page = z.strictObject({
  /** Gedruckte Seitenzahl. Es gilt die Reihenfolge der Liste, Lücken sind erlaubt. */
  label,
  /** Absätze trennt `\n` */
  text: text.max(600),
  /** Randbemerkung */
  note: text.max(60).optional(),
});

export const book = z.strictObject({
  schemaVersion,
  id,
  /** Steht über jeder Seite */
  title: text.max(36),
  /** Hier schlägt es auf: ein `label` */
  start: label,
  pages: z.array(page).min(1).max(40),
});

export type Book = z.infer<typeof book>;
