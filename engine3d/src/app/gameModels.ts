// Welche GLB ein Spiel überhaupt laden kann. Laufzeit und Auslieferung (tools/auslieferung) fragen beide hier, damit online nie
// ein Modell fehlt. Lädt ein neues Bauteil selbst Modelle, gehört seine Regel hierher (gameModels.test.ts zählt die Ladestellen).
import type { ContentIndex } from "@engine/core/content/load.ts";
import { normalOf } from "../../assets-src/kit/figur/limits.ts";
import { BOOK_ASSET } from "../ui/book/origin.ts";
import { assetsOf, type Rooms3D } from "./roomWork.ts";

/** Bildchen und Nahansicht der Tasche (ui/items/studio.ts) */
export const itemModels = ({ items }: Pick<ContentIndex, "items">): string[] => [...items.keys()];
/** Was die Seiten des Rezeptbuchs zeigen (ui/book/stage.ts). Ohne Rezepte gibt es kein Buch. */
export const resultModels = ({ recipes }: Pick<ContentIndex, "recipes">): string[] => [...recipes.values()].map(({ def }) => def.result);

/** Alle Modelle, nach denen `game` fragen kann, gebaut oder nicht. `players`: wen man spielen kann */
export function namedModels(game: Rooms3D, players: readonly string[]): Set<string> {
  const { content } = game, results = resultModels(content);
  return new Set([...players, ...[...content.rooms.keys()].flatMap((room) => assetsOf(room, game)), ...itemModels(content), ...results, ...(results.length ? [BOOK_ASSET] : [])]);
}
/** Was davon gebaut ist, samt den feinen Fassungen der Figuren (modelFiles.ts) */
export function modelsOf(game: Rooms3D, players: readonly string[], built: readonly string[]): string[] {
  const named = namedModels(game, players);
  return built.filter((id) => named.has(normalOf(id) ?? id));
}
/** Was vor dem Titel lädt: Startraum und Spielfiguren in der normalen Fassung (roomFiles.ts) */
export const firstModels = (game: Rooms3D, room: string, players: readonly string[], built: readonly string[]): string[] =>
  [...new Set([...players, ...assetsOf(room, game)])].filter((id) => built.includes(id));
