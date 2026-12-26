export type GameDirs = { content: string; world: string };
export type Game = GameDirs & { id: string; title: string; /** Titel im Browser-Tab, sonst „<title> in 3D“ */ page?: string; /** Überschrift der Hilfe, sonst „Hilfe“ */ help?: string; /** Datei mit dem eigenen Code des Spiels, ab engine3d/ */ extras?: string; /** Datei mit den eigenen Bausteinen der Szenen, ab engine3d/ */ blocks?: string; /** vorläufig: nur zum Spielen im Entwicklungs-Server, nie im Build */ draft?: true };
export const GAMES: Record<"demo" | "hauptspiel" | "kapitel1", Omit<Game, "id">>;
export function gameNamed(id: string): Game;
export function gameOf(env: Record<string, string | undefined>): Game;
export function gameDirs(root: string): Game[];
export function roomClashes(games: Iterable<[string, Iterable<string>]>): string[];
export function namesOf(game: { id: string; title: string; page?: string; help?: string }): { id: string; title: string; page: string; help: string };
export function refuseDraft(game: { id: string; draft?: true }): void;
