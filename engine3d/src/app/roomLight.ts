// Licht des gewählten Spiels: welche Räume eigene Lichtwerte haben, und ihre gebackenen Dateien. assets-out/licht enthält die
// Räume aller Spiele, geladen werden nur die eigenen: Allein die der Demo sind 42 MB.
import { setLitRooms } from "../features/light/rooms.ts";
import { loadLights, type LoadedLight } from "../render/baked/loadLights.ts";
import type { Palettes } from "../world/palettes.ts";
import type { RoomLight } from "../features/light/values.ts";

type Built = Readonly<Record<string, readonly string[]>>;

/** Nur die Lichtdateien der Räume dieses Spiels */
export const ownLights = (built: Built, rooms: readonly Pick<RoomLight, "room">[]): Built =>
  Object.fromEntries(Object.entries(built).filter(([id]) => rooms.some((r) => r.room === id)));

/** Vor `createStage` aufrufen. `built`: Lichtdateien aus virtual:built-assets, `palettes`: Farbwelten des Spiels */
export function prepareLight(rooms: readonly RoomLight[], built: Built, palettes?: Palettes): Promise<Map<string, LoadedLight>> {
  setLitRooms(rooms, palettes);
  return loadLights(ownLights(built, rooms));
}
