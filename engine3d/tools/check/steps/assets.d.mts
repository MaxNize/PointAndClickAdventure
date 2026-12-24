type Budget = { triangles: number; size: readonly number[]; tolerance?: number };
type Found = { errors: string[]; hints: string[]; triangles: number };
export type Checked = { id: string; error?: string; budget?: Budget; found?: Found };
/** Meldungen zu einem Asset: Es baut nicht, oder seine GLB bricht Regeln. */
export function failures(asset: { id: string; error?: string }, found?: { errors: string[] }): string[];
/** Summe der Dreiecke aller Assets je Raum. `rooms`: Raum → IDs seiner Assets, `triangles`: Asset → Dreiecke. */
export function roomTriangles(rooms: ReadonlyMap<string, readonly string[]>, triangles: ReadonlyMap<string, number>): string[];
export function summary(checked: readonly Checked[], rooms: ReadonlyMap<string, readonly string[]>): { errors: string[]; info: string };
/** Räume aller Spiele und die IDs ihrer Assets */
export function allRooms(root: string): Map<string, string[]>;
