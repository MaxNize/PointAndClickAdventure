// Lädt alle Inhaltsdateien (FA-E-01, NF-W-01). Reiner Kern: Die Dateien liefert ein Adapter (Browser oder Node),
// dieser Code kennt weder Dateisystem noch import.meta.glob.
import { id as idFormat } from "../schema/common.ts";
import type { Animations, Book, Character, ContentError, ContentKind, ContentOf, Counter, Cutscene, Dialog, Game, Item, Prop, Recipe, Room, Scale } from "../schema/index.ts";
import { parseContent } from "../schema/index.ts";
import { classifyPath, type ContentFileKind } from "./paths.ts";

/** Pfad (`content/…`) → Inhalt: JSON bereits geparst, SVG als Text. */
export type ContentFiles = Record<string, unknown>;

/**
 * Effektliste, die kein Autor geschrieben hat: Sie stellt den Spielstand nach, mit dem ein anderes Spiel endet. `where`: Ort in der
 * Datei. Nur hier darf ein `setFlag` auch Flags setzen, die sonst die Engine führt (FA-E-69).
 */
export type CarriedState = { file: string; where: string };

export type RoomEntry = { def: Room; svg: string; file: string };
export type CharacterEntry = { def: Character; svg?: string; animations?: Animations; file: string };
/**
 * Gegenstand (FA-G-11): geprüfte item.json, dazu world.svg (Darstellung im Raum) und icon.svg (Inventar), falls vorhanden.
 * Typ und Höchstmenge passen erst nach `validateContent` sicher zusammen (item.quest-max-missing).
 */
export type ItemEntry = { def: Item; worldSvg?: string; iconSvg?: string; file: string };
/** Prop (FA-E-25): geprüfte prop.json, dazu prop.svg, falls vorhanden, und die Kategorie aus dem Pfad. */
export type PropEntry = { def: Prop; svg?: string; category: string; file: string };
/** Rezept (FA-G-01): geprüfte recipes/<id>.json. */
export type RecipeEntry = { def: Recipe; file: string };
/** Handlungszähler (FA-E-69): geprüfte counters/<id>.json. */
export type CounterEntry = { def: Counter; file: string };
/** Waage (FA-E-67): geprüfte scales/<id>.json. */
export type ScaleEntry = { def: Scale; file: string };
/** Lesbares Buch (FA-E-78): geprüfte books/<id>.json. */
export type BookEntry = { def: Book; file: string };

export type ContentIndex = {
  game?: Game;
  rooms: Map<string, RoomEntry>;
  characters: Map<string, CharacterEntry>;
  items: Map<string, ItemEntry>;
  dialogs: Map<string, Dialog>;
  cutscenes: Map<string, Cutscene>;
  /** wiederverwendbare Deko, Schlüssel ist die Prop-ID (FA-E-25) */
  props: Map<string, PropEntry>;
  /** Rezepte in Dateireihenfolge, die Reihenfolge im Buch gibt `page` vor (recipes/book.ts) */
  recipes: Map<string, RecipeEntry>;
  counters: Map<string, CounterEntry>;
  scales: Map<string, ScaleEntry>;
  books: Map<string, BookEntry>;
};

/** Leerer Index. Wer einen Index von Hand baut, beginnt hier oder übernimmt einen vorhandenen per Spread. */
export const emptyContentIndex = (): ContentIndex => ({
  rooms: new Map(), characters: new Map(), items: new Map(), dialogs: new Map(), cutscenes: new Map(), props: new Map(),
  recipes: new Map(), counters: new Map(), scales: new Map(), books: new Map(),
});

export type LoadResult = { content: ContentIndex; errors: ContentError[] };

/**
 * `firstFiles`: erste item.json je Gegenstands-ID (FA-G-14) und erste prop.json je Prop-ID (FA-E-26), auch wenn sie
 * ungültig ist
 */
type Ctx = { files: ContentFiles; content: ContentIndex; errors: ContentError[]; firstFiles: Record<"item" | "prop", Map<string, string>> };
/** `folder`: Typordner eines Gegenstands oder Kategorie eines Props, siehe `classifyPath` */
type Handler = (ctx: Ctx, id: string, file: string, folder?: string) => void;

const err = (code: string, file: string, message: string): ContentError => ({ code, file, message });

/** Parst eine JSON-Datei und prüft, ob ihre `id` zum Ordner- oder Dateinamen passt. */
function parse<K extends ContentKind>(ctx: Ctx, kind: K, id: string, file: string) {
  const r = parseContent(kind, ctx.files[file], file);
  if (!r.ok) {
    ctx.errors.push(...r.errors);
    return undefined;
  }
  const value = r.value as { id?: unknown };
  if (typeof value.id === "string" && value.id !== id) {
    ctx.errors.push(err("content.id-mismatch", file, `id „${value.id}“ weicht vom Namen „${id}“ ab`));
    return undefined;
  }
  return r.value;
}

const DUPLICATE = {
  item: { code: "item.id-duplicate", label: "Gegenstand" },
  prop: { code: "prop.id-duplicate", label: "Prop" },
} as const;

/**
 * Merkt sich die erste Datei je ID. Kommt die ID ein zweites Mal vor, wird das gemeldet, beide Pfade stehen in der
 * Meldung, und die zweite Datei wird nicht geladen. Die erste in Sortierreihenfolge gilt (FA-G-14, FA-E-26).
 */
function isFirst(ctx: Ctx, kind: "item" | "prop", id: string, file: string): boolean {
  const first = ctx.firstFiles[kind].get(id);
  if (first === undefined) {
    ctx.firstFiles[kind].set(id, file);
    return true;
  }
  const { code, label } = DUPLICATE[kind];
  ctx.errors.push(err(code, file, `${label} „${id}“ gibt es unter ${first} und ${file}`));
  return false;
}

const siblingSvg = (ctx: Ctx, file: string, name: string) => {
  const svg = ctx.files[file.replace(/[^/]+$/, name)];
  return typeof svg === "string" ? svg : undefined;
};

/** Art, die nur aus einer JSON-Datei besteht: `into` nennt ihren Platz im Index. Eine weitere Art ist eine Zeile unten. */
const jsonOnly = <K extends ContentKind>(kind: K, into: (content: ContentIndex) => Map<string, { def: ContentOf<K>; file: string }>): Handler =>
  (ctx, id, file) => {
    const def = parse(ctx, kind, id, file);
    if (def) into(ctx.content).set(id, { def, file });
  };

const HANDLERS: Record<ContentFileKind, Handler | undefined> = {
  game: (ctx, _id, file) => {
    ctx.content.game = parse(ctx, "game", "", file);
  },
  room: (ctx, id, file) => {
    const def = parse(ctx, "room", id, file);
    const svg = siblingSvg(ctx, file, "room.svg");
    if (def && svg === undefined) ctx.errors.push(err("room.svg-missing", file, "room.svg fehlt neben room.json"));
    if (def && svg !== undefined) ctx.content.rooms.set(id, { def, svg, file });
  },
  character: (ctx, id, file) => {
    const def = parse(ctx, "character", id, file);
    if (!def) return;
    const animFile = file.replace(/[^/]+$/, "animations.json");
    const animations = animFile in ctx.files ? parse(ctx, "animations", id, animFile) : undefined;
    ctx.content.characters.set(id, { def, svg: siblingSvg(ctx, file, "character.svg"), animations, file });
  },
  dialog: (ctx, id, file) => {
    const def = parse(ctx, "dialog", id, file);
    if (def) ctx.content.dialogs.set(id, def);
  },
  cutscene: (ctx, id, file) => {
    const def = parse(ctx, "cutscene", id, file);
    if (def) ctx.content.cutscenes.set(id, def);
  },
  // Eine ID an mehreren Orten (flach, quest/, alchemie/): die erste Datei in Sortierreihenfolge gilt (FA-G-14).
  item: (ctx, id, file) => {
    if (!isFirst(ctx, "item", id, file)) return;
    const def = parse(ctx, "item", id, file);
    if (def) ctx.content.items.set(id, { def, worldSvg: siblingSvg(ctx, file, "world.svg"), iconSvg: siblingSvg(ctx, file, "icon.svg"), file });
  },
  // Kategorie nach der ID-Regel, prop.json nach Schema, prop.svg daneben (FA-E-25). Eine ID über alle Kategorien nur
  // einmal (FA-E-26).
  prop: (ctx, id, file, category = "") => {
    if (!idFormat.safeParse(category).success) {
      ctx.errors.push(err("prop.category-invalid", file, `Kategorie „${category}“ verletzt das ID-Format`));
      return;
    }
    if (!isFirst(ctx, "prop", id, file)) return;
    const def = parse(ctx, "prop", id, file);
    if (!def) return;
    const svg = siblingSvg(ctx, file, "prop.svg");
    if (svg === undefined) ctx.errors.push(err("prop.svg-missing", file, "prop.svg fehlt neben prop.json"));
    ctx.content.props.set(id, { def, svg, category, file });
  },
  recipe: jsonOnly("recipe", (content) => content.recipes),
  counter: jsonOnly("counter", (content) => content.counters),
  scale: jsonOnly("scale", (content) => content.scales),
  book: jsonOnly("book", (content) => content.books),
  // SVGs und animations.json lädt der zugehörige JSON-Handler mit. Ohne gültige JSON-Datei gibt es den Eintrag nicht.
  roomSvg: undefined,
  characterSvg: undefined,
  animations: undefined,
  itemWorld: undefined,
  itemIcon: undefined,
  propSvg: undefined,
};

function checkGame(ctx: Ctx) {
  const { game, rooms } = ctx.content;
  if (!game) {
    if (!("content/game.json" in ctx.files)) ctx.errors.push(err("content.game-missing", "content/game.json", "game.json fehlt"));
    return;
  }
  const start = rooms.get(game.startRoom);
  if (!start) ctx.errors.push(err("content.ref-missing", "content/game.json", `startRoom „${game.startRoom}“ gibt es nicht`));
  else if (!start.def.spawns[game.startSpawn])
    ctx.errors.push(err("content.ref-missing", "content/game.json", `startSpawn „${game.startSpawn}“ gibt es in „${game.startRoom}“ nicht`));
}

export function loadContent(files: ContentFiles): LoadResult {
  const content = emptyContentIndex();
  const ctx: Ctx = { files, content, errors: [], firstFiles: { item: new Map(), prop: new Map() } };
  for (const file of Object.keys(files).sort()) {
    const c = classifyPath(file);
    if (c.kind === "unknown") ctx.errors.push(err("content.unknown-file", file, "Datei passt nicht ins Verzeichnisschema"));
    else if (c.kind !== "later") HANDLERS[c.kind]?.(ctx, c.id, file, c.folder);
  }
  checkGame(ctx);
  return { content, errors: ctx.errors };
}
