// Inhaltsarten, die nur aus einer JSON-Datei bestehen (`content/<ordner>/<id>.json`), und ihr Platz im Index. Eine weitere Art ist
// ein Eintrag in `JSON_KINDS`, dazu Schema (schema/index.ts), Pfad (paths.ts) und die Map im `ContentIndex` (load.ts).
import type { Book, ClockDef, ContentOf, Counter, Recipe, Scale } from "../schema/index.ts";
import type { ContentIndex } from "./load.ts";

/** Rezept (FA-G-01): geprüfte recipes/<id>.json. */
export type RecipeEntry = { def: Recipe; file: string };
/** Handlungszähler (FA-E-69): geprüfte counters/<id>.json. */
export type CounterEntry = { def: Counter; file: string };
/** Waage (FA-E-67): geprüfte scales/<id>.json. */
export type ScaleEntry = { def: Scale; file: string };
/** Lesbares Buch (FA-E-78): geprüfte books/<id>.json. */
export type BookEntry = { def: Book; file: string };
/** Sanduhr (FA-E-65): geprüfte clocks/<id>.json. */
export type ClockEntry = { def: ClockDef; file: string };

export type JsonKind = "recipe" | "counter" | "scale" | "book" | "clock";

export const JSON_KINDS: { readonly [K in JsonKind]: (content: ContentIndex) => Map<string, { def: ContentOf<K>; file: string }> } = {
  recipe: (content) => content.recipes,
  counter: (content) => content.counters,
  scale: (content) => content.scales,
  book: (content) => content.books,
  clock: (content) => content.clocks,
};
