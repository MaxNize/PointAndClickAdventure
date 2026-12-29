import type { Game } from "./games.mjs";

export const ROOT: string;
export function packageDir(name: string): string;
export const GAME: Game;
export const CONTENT_DIR: string;
export const WORLD_DIR: string;
export const ALIAS: Record<"@engine" | "@content" | "@world" | "@baseContent" | "@baseWorld" | "@bottomContent" | "@bottomWorld" | "@groundContent" | "@groundWorld" | "@game", string>;
