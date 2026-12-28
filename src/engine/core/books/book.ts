// Lesbare Bücher (FA-E-78, Asset-Vertrag: Lesbares Buch): Effekt `openBook` und die Befehle `read`, `turnPage` und `closeBook`.
// Regal und Inventar nennen dieselbe Datei, deshalb zeigen sie denselben Text. Ein offenes Buch hält die Effektliste an wie ein
// Gespräch, die Spielzeit läuft weiter. Es ist flüchtig und steht nicht im Spielstand.
//
// Der Kern kann es selbst schließen (`shutBook`): beim Vorspulen einer Zwischensequenz und im Lösungsweg (walkthrough/settle.ts).
import type { ContentIndex } from "../content/load.ts";
import type { EffectContext, EffectOf, Outcome } from "../effects/types.ts";
import { heldError } from "../interaction/items/held.ts";
import type { CommandContext, CommandResult } from "../runtime/commands.ts";
import type { GameState } from "../runtime/state.ts";
import type { Book } from "../schema/index.ts";

/** Offenes Buch in `GameState.book`. `page`: Stelle in `pages`, ab 0. Jede Änderung ist ein neues Objekt. */
export type OpenBook = { readonly book: string; readonly page: number };

type Open = Pick<EffectContext, "state" | "events">;

const OK: CommandResult = { ok: true };
const fail = (code: string, message: string): CommandResult => ({ ok: false, error: { code, message } });

/** Das offene Buch mit seinem Inhalt, `undefined` ohne. `page` liegt immer im Buch, auch wenn neuer Inhalt kürzer ist (FA-DEV-08). */
export function readBook(content: ContentIndex, state: Pick<GameState, "book">): { def: Book; page: number } | undefined {
  const def = state.book && content.books.get(state.book.book)?.def;
  return def && { def, page: Math.min(state.book!.page, def.pages.length - 1) };
}

/** Schließt das offene Buch. Rückgabe: ob eines offen war. Die wartende Effektliste läuft mit dem nächsten `tick` oder `runEffects` weiter. */
export function shutBook({ state, events }: Open): boolean {
  if (!state.book) return false;
  const { book } = state.book;
  state.book = undefined;
  events.emit("bookClosed", { book });
  return true;
}

/** Handler für `openBook`: schlägt das Buch bei `start` auf und wartet, bis es zu ist. */
export function openBook(ctx: EffectContext, { book }: EffectOf<"openBook">): Outcome {
  const { state, events } = ctx, def = ctx.content.books.get(book)?.def;
  if (!def) return { error: { code: "effect.book-missing", message: `Buch „${book}“ gibt es nicht` } };
  state.book = { book, page: Math.max(0, def.pages.findIndex((p) => p.label === def.start)) };
  events.emit("bookOpened", { book, page: state.book.page });
  return {
    wait: {
      advance() {
        if (state.book && !readBook(ctx.content, state)) shutBook(ctx); // Neuer Inhalt ohne dieses Buch: Niemand könnte es noch schließen.
        return state.book ? undefined : 0;
      },
      finish: () => void shutBook(ctx),
    },
  };
}

type BookContext = Pick<CommandContext, "content" | "state" | "events" | "runEffects">;

/** Befehl `read`: liest ein Buch aus dem Inventar. Ohne `book` in item.json `item.book-missing`. */
export function readItem({ content, state, runEffects }: BookContext, { item }: { item: string }): CommandResult {
  const notHeld = heldError(content, state, item);
  if (notHeld) return notHeld;
  const book = content.items.get(item)?.def.book;
  if (book === undefined) return fail("item.book-missing", `Gegenstand „${item}“ ist kein Buch, in item.json fehlt „book“`);
  runEffects([{ type: "openBook", book }]);
  return OK;
}

const noBook = (type: string) => fail("command.book-closed", `Kein Buch offen, „${type}“ hat nichts zu tun`);

/** Befehl `turnPage`: eine Seite weiter oder zurück. Vor der ersten und nach der letzten bleibt alles, wie es ist. */
export function turnPage({ content, state, events }: BookContext, { by }: { by: 1 | -1 }): CommandResult {
  const open = readBook(content, state);
  if (!open) return noBook("turnPage");
  const page = open.page + by;
  if (page < 0 || page >= open.def.pages.length) return OK;
  state.book = { book: open.def.id, page };
  events.emit("pageTurned", state.book);
  return OK;
}

/** Befehl `closeBook`: Danach läuft die Effektliste gleich weiter, ohne auf `tick` zu warten. */
export function closeBook(ctx: BookContext): CommandResult {
  if (!shutBook(ctx)) return noBook("closeBook");
  ctx.runEffects([]);
  return OK;
}
