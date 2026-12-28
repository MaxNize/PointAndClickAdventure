// Ein Spielstand als Datei (docs/handbuch/02-spielen-und-pruefen.md, FA-DEV-31): derselbe Text wie im Speicher des Browsers
// (docs/vertrag/spielstand.md), nur eingerückt. Geprüft wird er, bevor sich irgendetwas ändert.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import { atRest, toSavedState } from "@engine/core/save/saveState.ts";
import type { Game } from "../app/game.ts";
import { fitState } from "../app/saving/fit.ts";
import { readRecord, type SaveRecord } from "../app/saving/record.ts";
import type { Session } from "../app/saving/session.ts";

export const textOf = (record: SaveRecord): string => `${JSON.stringify(record, null, 2)}\n`;

/** `stand-<spiel>-<raum>-<zeit>.json`, die Zeit wie im Stand (UTC) */
export const fileName = ({ game, state, savedAt }: SaveRecord): string =>
  `${["stand", game, state.room, savedAt.slice(0, 19).replace("T", "-").replaceAll(":", "")].filter(Boolean).join("-")}.json`;

/**
 * Der Stand zum Sichern. `now`: genau dieser Augenblick. Sonst der letzte automatische, denn im Titel, in einer Szene, im Gespräch und nach
 * dem Ende gibt es keinen neuen. Hat dieses Spiel noch nichts gesichert, gibt es keinen.
 */
export function currentRecord(saves: Pick<Session, "wrap" | "latest">, game: Pick<Game, "ctx" | "player"> | undefined, begun: boolean): { record: SaveRecord; now: boolean } | undefined {
  if (game && begun) {
    const { runtime } = game.ctx.host, { state } = runtime;
    if (!state.ended && atRest(runtime.busy, state, runtime.approaching)) return { record: saves.wrap(game, toSavedState(state)), now: true };
  }
  const { latest } = saves;
  return latest && { record: latest, now: false };
}

/** Lädt dieser Text? Wenn nicht, der Grund mit Code `stand.*`. */
export function checkFile(text: string, game: string, contentOf: (figure: string) => ContentIndex | undefined): RuntimeError | undefined {
  const read = readRecord(text, game);
  if (!read.ok) return read.error;
  const content = contentOf(read.record.figure), fitted = content && fitState(content, read.record.state);
  return !fitted || fitted.ok ? undefined : fitted.error;
}
