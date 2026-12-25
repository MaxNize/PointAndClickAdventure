export type GameDirs = { content: string; world: string };
export type Game = GameDirs & { id: string; title: string; /** Datei mit dem eigenen Code des Spiels, ab engine3d/ */ extras?: string; /** Datei mit den eigenen Bausteinen der Szenen, ab engine3d/ */ blocks?: string };
export const GAMES: Record<"demo" | "hauptspiel", Omit<Game, "id">>;
export function gameNamed(id: string): Game;
export function gameOf(env: Record<string, string | undefined>): Game;
export function gameDirs(root: string): Game[];
export function roomClashes(games: Iterable<[string, Iterable<string>]>): string[];
