import type { Runtime } from "@engine/core/runtime/runtime.ts";
import type { StateSnapshot } from "@engine/core/runtime/state.ts";
import type { LoadedGame } from "../../src/world/loadGame.ts";

export type Failure = { code: string; message: string; /** ab 0, -1 vor dem ersten Schritt */ step: number };
export type WayResult = { ended: boolean; state: StateSnapshot | undefined; errors: Array<{ code: string; message: string }>; failure: Failure | undefined };
/** Datei unter `wege/`, ungeprüft: Das Format prüft `playWay`. */
export type WayFile = { steps?: Array<{ do: string; option?: string }>; from?: { flags?: string[] }; expect?: { flags?: string[]; items?: string[]; without?: string[] } };
export function readWays(dir: string): Array<{ name: string; way: WayFile }>;
export function playWay(game: Pick<LoadedGame, "content">, way: unknown, after?: (state: StateSnapshot, step: number) => void, watch?: (runtime: Runtime) => void): WayResult;
export function unknownNames(game: Pick<LoadedGame, "content">, way: WayFile): string[];
