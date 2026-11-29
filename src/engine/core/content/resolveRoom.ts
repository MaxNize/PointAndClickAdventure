// Raum zum Betreten auflösen (NF-V-04 Fehlerraum). Der Loader hat jede Raumdefinition mit Zod geprüft und ungültige
// verworfen. Hier wird daraus entweder der geprüfte Raum oder genau ein Fehler mit Code, Datei und Meldung, den die
// Darstellung im Fehlerraum zeigt. Keine Ausnahme: Das Spiel läuft weiter.
import type { ContentError } from "../schema/index.ts";
import type { ContentIndex, RoomEntry } from "./load.ts";

export type RoomResult = { ok: true; room: RoomEntry } | { ok: false; error: ContentError };

const GAME_FILE = "content/game.json";

const fail = (error: ContentError): RoomResult => ({ ok: false, error });

/**
 * @param content geladener Inhalt (`validateContent`)
 * @param errors alle Fehler beim Laden, auch die des Adapters (z. B. `content.json-invalid`)
 * @returns den geprüften Raum oder den ersten Fehler einer Datei des Raums, sonst `content.ref-missing`
 */
export function resolveRoom(content: ContentIndex, errors: readonly ContentError[], roomId: string): RoomResult {
  const room = content.rooms.get(roomId);
  if (room) return { ok: true, room };
  const dir = `content/rooms/${roomId}/`;
  const own = errors.find((e) => e.file.startsWith(dir));
  return fail(own ?? { code: "content.ref-missing", file: `${dir}room.json`, message: `Raum „${roomId}“ gibt es nicht` });
}

/** Startraum aus game.json. Fehlt game.json oder ist sie ungültig, ist ihr Fehler der Grund. */
export function resolveStartRoom(content: ContentIndex, errors: readonly ContentError[]): RoomResult {
  if (content.game) return resolveRoom(content, errors, content.game.startRoom);
  const own = errors.find((e) => e.file === GAME_FILE);
  return fail(own ?? { code: "content.game-missing", file: GAME_FILE, message: "game.json fehlt" });
}
