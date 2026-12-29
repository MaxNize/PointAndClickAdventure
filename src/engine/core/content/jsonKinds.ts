// Inhaltsarten, die nur aus einer JSON-Datei bestehen (`content/<ordner>/<id>.json`). Eine weitere Art ist ein Eintrag in `JSON_KINDS`
// und ihr Schema (schema/index.ts). Pfad (paths.ts), Laden und die Map im Index (load.ts) entstehen daraus.
import type { Board, Book, ClockDef, ContentOf, Counter, Epilog, Recipe, Round, Scale, Timing } from "../schema/index.ts";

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
/** Brett (FA-E-62, FA-E-68, FA-E-70): geprüfte boards/<id>.json. */
export type BoardEntry = { def: Board; file: string };
/** Schrittrunde (FA-E-71, FA-E-72): geprüfte rounds/<id>.json. */
export type RoundEntry = { def: Round; file: string };
/** Epilog (FA-E-79): geprüfte epilogs/<id>.json. */
export type EpilogEntry = { def: Epilog; file: string };
/** Zeitspiel (FA-E-63, FA-E-64): geprüfte timings/<id>.json. */
export type TimingEntry = { def: Timing; file: string };

/** Art → Ordner unter content/. Die Map im `ContentIndex` heißt wie der Ordner. */
export const JSON_KINDS = { recipe: "recipes", counter: "counters", scale: "scales", book: "books", clock: "clocks", board: "boards", round: "rounds", epilog: "epilogs", timing: "timings" } as const;

export type JsonKind = keyof typeof JSON_KINDS;
/** Je Ordner eine Map, Schlüssel ist die ID, in Dateireihenfolge. Die Reihenfolge der Rezepte im Buch gibt `page` vor (recipes/book.ts). */
export type JsonMaps = { [K in JsonKind as (typeof JSON_KINDS)[K]]: Map<string, { def: ContentOf<K>; file: string }> };

export const JSON_KIND_NAMES = Object.keys(JSON_KINDS) as readonly JsonKind[];
export const emptyJsonMaps = (): JsonMaps => Object.fromEntries(Object.values(JSON_KINDS).map((folder) => [folder, new Map()])) as unknown as JsonMaps;
