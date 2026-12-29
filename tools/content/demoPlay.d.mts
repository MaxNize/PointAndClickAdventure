// Typen für demoPlay.mjs, damit E2E-Specs den Abspieler unter `strict` importieren können (FA-DEV-11). Ohne Importe
// aus src/, die Node-Konfiguration von tsc kennt keine .ts-Endungen in Importpfaden.
export declare const WALKTHROUGH_FILE: string;
export declare const DEFAULTS: Readonly<{ tickMs: number; maxStepMs: number }>;
export type PlayResult = {
  ended: boolean;
  /** `StateSnapshot` aus src/engine/core/runtime/state.ts */
  state: { room: string; player: { x: number; y: number; facing: string; path: [number, number][] }; flags: string[]; inventory: Record<string, number> } | undefined;
  errors: Array<{ code: string; message: string }>;
  failure: { code: string; message: string; step: number } | undefined;
};
export declare function playWalkthrough(files: Record<string, unknown>, walkthrough: unknown, options?: Partial<typeof DEFAULTS>): PlayResult;
export declare function playContentDir(dir: string, options?: Partial<typeof DEFAULTS>): PlayResult;
export declare function toCommand(step: unknown): { ok: true; command: unknown } | { ok: false; message: string };
export declare function playStep(rt: unknown, step: unknown, options: { tickMs: number }): { ok: true } | { ok: false; message: string; error?: { code: string; message: string } };
export declare function atRest(rt: unknown): boolean;
export declare function settle(rt: unknown, options: typeof DEFAULTS, untilBusy?: boolean): boolean;
