export const BASE_PORT: number;
export const PORT_RANGE: number;
export function portForPath(dir: string): number;
export function e2ePort(cwd?: string, env?: Record<string, string | undefined>): number;
