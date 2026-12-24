/** Baut nur, was nicht mehr frisch ist. */
export function buildAssets(ids?: string[], options?: { force?: boolean }): Promise<{ id: string; error?: string }[]>;
