export const RAYS: number;
export const DRAFT_RAYS: number;
export function lightKey(room: string, options?: { root?: string; rays?: number }): string;
export function bakedKey(room: string, dir?: string): string | undefined;
export function holdKeys(rooms: readonly string[], options?: { root?: string; rays?: number }): { key(room: string): string | undefined; /** Hat sich seit dem Festhalten etwas geändert, wovon das Licht abhängt? */ changed(room: string): boolean };
