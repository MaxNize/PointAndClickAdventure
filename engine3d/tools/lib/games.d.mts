export type GameDirs = { content: string; world: string };
export type Game = GameDirs & { id: string; title: string };
export const GAMES: Record<"demo" | "hauptspiel", GameDirs & { title: string }>;
export function gameNamed(id: string): Game;
export function gameOf(env: Record<string, string | undefined>): Game;
export function gameDirs(root: string): Game[];
export function roomClashes(games: Iterable<[string, Iterable<string>]>): string[];
