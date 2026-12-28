export function buildName(git: (args: string[]) => string): string;
export const gitIn: (cwd: string) => (args: string[]) => string;
