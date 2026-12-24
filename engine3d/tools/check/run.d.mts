export type Result = { errors: string[]; warnings?: string[]; info?: string };
export type Step = { name: string; order?: number; browser?: boolean; run(ctx: { root?: string; strict?: boolean }): Result | Promise<Result> };
/** Führt die Schritte nacheinander aus und gibt die Zahl der roten zurück. */
export function runSteps(steps: readonly Step[], ctx: { root?: string; strict?: boolean }, log?: (line: string) => void): Promise<number>;
