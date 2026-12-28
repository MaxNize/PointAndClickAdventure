// Prüfungen der lesbaren Bücher (FA-E-78, Asset-Vertrag: Lesbares Buch). Verweise auf ein Buch prüft references.ts.
import type { ContentError } from "../schema/index.ts";
import type { BookEntry, ContentIndex } from "./load.ts";

function errorsOf({ def: { start, pages }, file }: BookEntry): ContentError[] {
  const labels = pages.map((p) => p.label), twice = new Set(labels.filter((l, i) => labels.indexOf(l) !== i));
  const errors = [...twice].map((l): ContentError => ({ code: "book.page-duplicate", file, message: `Seite „${l}“ kommt mehrmals vor` }));
  if (!labels.includes(start)) errors.push({ code: "book.start-missing", file, message: `start „${start}“ ist keine Seite des Buchs` });
  return errors;
}

export const bookErrors = (content: ContentIndex): ContentError[] => [...content.books.values()].flatMap(errorsOf);
