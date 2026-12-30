// Das durchgehende Spiel (`CHAINS` in tools/lib/games.mjs): derselbe Stapel aus Schichten wie beim letzten Kapitel, er beginnt aber beim
// untersten Spiel. Hier stehen seine Kapitel und der Anfang des nächsten aus dem Endstand. Regeln: docs/vertrag/kapitelwechsel.md.
import type { ContentFiles, ContentIndex } from "@engine/core/content/load.ts";
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import { checkSavedState } from "@engine/core/save/checkState.ts";
import { parseContent, type ContentError } from "@engine/core/schema/index.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { parseLayer } from "./layer.ts";
import { joinStack, type LevelFiles, type Stacked } from "./layerStack.ts";

/** `since`: Flag, ab dem das Kapitel gilt, das erste hat keines. Raum und Platz stehen in seiner `game.json`. */
export type Chapter = { readonly id: string; readonly name: string; readonly since?: string; readonly startRoom: string; readonly startSpawn: string };
type Names = readonly { readonly id: string; readonly name: string }[];
/** Ohne `layer`: Es beginnt nicht mit dem festen Anfang einer Schicht. */
export type Chained = Stacked & { chapters: readonly Chapter[] };
export type NextStart = { ok: true; /** Platz in der Liste der Kapitel */ chapter: number; state: SavedState } | { ok: false; error: RuntimeError };

const GAME_FILE = "content/game.json", FROM_BOTTOM = [GAME_FILE, "content/walkthrough.json"];

function chapterAt({ id, name }: Names[number], { files, layer }: LevelFiles, errors: ContentError[]): Chapter[] {
  const game = parseContent("game", files[GAME_FILE], GAME_FILE);
  // Die unterste `game.json` prüft der Kern, die übrigen sieht er nicht.
  if (!game.ok) { if (layer) errors.push(...game.errors.map((e) => ({ ...e, message: `${name}: ${e.message}` }))); return []; }
  const since = layer && parseLayer(layer.text, layer.file).layer?.since, { startRoom, startSpawn } = game.value;
  return [{ id, name, ...(since !== undefined && { since }), startRoom, startSpawn }];
}

/** Der Stapel beginnt beim untersten Spiel: dessen `game.json` und Lösungsweg, kein `layer`. Sonst ist er der des letzten Kapitels. */
export function joinChain(names: Names, bottom: LevelFiles, ...layers: readonly LevelFiles[]): Chained {
  const stack = joinStack(bottom, ...layers), errors = [...stack.errors];
  delete stack.layer;
  const files: ContentFiles = Object.fromEntries(Object.entries(stack.files).filter(([file]) => !FROM_BOTTOM.includes(file)));
  for (const file of FROM_BOTTOM) if (file in bottom.files) files[file] = bottom.files[file];
  return { ...stack, files, chapters: [bottom, ...layers].flatMap((level, i) => chapterAt(names[i]!, level, errors)), errors };
}

/** Höchstes Kapitel, dessen `since` gesetzt ist, sonst 0 */
export const chapterOf = (chapters: readonly Chapter[], flags: ReadonlySet<string>): number =>
  Math.max(0, chapters.findLastIndex(({ since }) => since !== undefined && flags.has(since)));

/** Anfang des nächsten Kapitels aus dem Endstand: alle Flags, das ganze Inventar in seiner Reihenfolge, dazu `since`. Gelöscht wird
 *  nichts, aufräumen muss das Kapitel in seinem Startraum. `undefined`: Es war das letzte. */
export function nextStart(content: ContentIndex, chapters: readonly Chapter[], end: SavedState): NextStart | undefined {
  const chapter = chapterOf(chapters, new Set(end.flags)) + 1, next = chapters[chapter];
  if (!next) return undefined;
  const fail = (reason: string): NextStart => ({ ok: false, error: { code: "stand.chapter-start", message: `„${next.name}“ kann nicht beginnen: ${reason}` } });
  const spawn = content.rooms.get(next.startRoom)?.def.spawns[next.startSpawn];
  if (!spawn) return fail(`Platz „${next.startSpawn}“ im Raum „${next.startRoom}“ gibt es nicht`);
  const { x, y, facing } = spawn, flags = next.since === undefined ? end.flags : [...end.flags, next.since];
  const state: SavedState = { schemaVersion: 1, room: next.startRoom, player: { x, y, facing }, inventory: end.inventory, flags }, wrong = checkSavedState(content, state);
  return wrong ? fail(`${wrong.message} (${wrong.code})`) : { ok: true, chapter, state };
}
