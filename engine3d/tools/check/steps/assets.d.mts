/** Meldungen zu einem Asset: Es baut nicht, oder seine GLB bricht Regeln. */
export function failures(asset: { id: string; error?: string }, found?: { errors: string[] }): string[];
