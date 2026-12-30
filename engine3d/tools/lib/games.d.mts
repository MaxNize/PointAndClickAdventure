export type GameDirs = { content: string; world: string; /** Spiel, über dem dieses als Schicht liegt */ over?: string; /** Nur bei einem durchgehenden Spiel (`CHAINS`): seine Kapitel, das erste zuerst */ chapters?: readonly string[] };
export type Game = GameDirs & { id: string; title: string; /** Titel im Browser-Tab, sonst „<title> in 3D“ */ page?: string; /** Überschrift der Hilfe, sonst „Hilfe“ */ help?: string; /** Datei mit dem eigenen Code des Spiels, ab engine3d/ */ extras?: string; /** Datei mit den eigenen Bausteinen der Szenen, ab engine3d/ */ blocks?: string; /** vorläufig: nur zum Spielen im Entwicklungs-Server, nie im Build */ draft?: true };
export const GAMES: Record<"demo" | "hauptspiel" | "kapitel1" | "kapitel2" | "kapitel3", Omit<Game, "id">>;
export type Chain = { chapters: readonly string[] } & Omit<Game, "id" | "content" | "world" | "over" | "chapters">;
export const CHAINS: Record<"gesamt", Chain>;
export function chainNamed(id: string, chains?: Record<string, Chain>): Game;
export type ChapterName = { id: string; name: string };
export function chapterNames(chapters: readonly string[]): ChapterName[];
export function gameNamed(id: string): Game;
export function stackOf<T extends { over?: string }>(game: T, games?: Record<string, Omit<Game, "id">>): [...Game[], T];
/** Eine Ebene: `layer` fehlt nur der untersten */
export type Level = { content: string; world: string; layer?: { file: string; text?: string } };
export function levelsOf(game: GameDirs, root: string): Level[];
export function gameOf(env: Record<string, string | undefined>): Game;
export function gameDirs(root: string): Game[];
export function roomClashes(games: Iterable<[string, Iterable<string>]>): string[];
export function namesOf(game: { id: string; title: string; page?: string; help?: string; chapter?: string; chapters?: readonly string[] }): { id: string; title: string; page: string; help: string; chapter: string; chapters?: ChapterName[] };
export function refuseDraft(game: { id: string; draft?: true }): void;
