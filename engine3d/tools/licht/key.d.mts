export const RAYS: number;
export const DRAFT_RAYS: number;
/** Dateien eines Raums, die nicht in den Schlüssel eingehen */
export const SILENT: readonly string[];
/** Was sich im Raum auflöst oder von einer Figur zurückbleibt und deshalb nicht mitgebacken wird, sortiert */
export function dissolveTargets(dissolves?: Readonly<Record<string, { asset?: string | undefined; node?: string | undefined; leaves?: string | undefined }>>): { assets: string[]; nodes: string[] };
/** `world`: Ordner der 3D-Daten des Spiels, Vorgabe `world3d` */
export type LightKeyOptions = { root?: string; rays?: number; world?: string };
export function lightKey(room: string, options?: LightKeyOptions): string;
export function bakedKey(room: string, dir?: string): string | undefined;
export function holdKeys(rooms: readonly string[], options?: LightKeyOptions): { key(room: string): string | undefined; /** Hat sich seit dem Festhalten etwas geändert, wovon das Licht abhängt? */ changed(room: string): boolean };
