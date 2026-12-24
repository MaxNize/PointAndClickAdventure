export const RAYS: number;
export const DRAFT_RAYS: number;
/** `world`: Ordner der 3D-Daten des Spiels, Vorgabe `world3d` */
export type LightKeyOptions = { root?: string; rays?: number; world?: string };
export function lightKey(room: string, options?: LightKeyOptions): string;
export function bakedKey(room: string, dir?: string): string | undefined;
export function holdKeys(rooms: readonly string[], options?: LightKeyOptions): { key(room: string): string | undefined; /** Hat sich seit dem Festhalten etwas geändert, wovon das Licht abhängt? */ changed(room: string): boolean };
