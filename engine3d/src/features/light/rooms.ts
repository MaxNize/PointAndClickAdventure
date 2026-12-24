// Räume mit eigenen Lichtwerten: jeder Raum des gewählten Spiels, dessen Dateien ein `look` haben. Alle anderen behalten das
// Graukastenlicht (world/greyLight.ts) und haben kein Hauptlicht. Gesetzt wird die Liste einmal, bevor die Bühne entsteht: im
// Spiel von app/roomLight.ts, in Node von world/testWorld.ts.
import type { ComposedRoom } from "../../world/room3d.ts";
import { readLight } from "./shared.ts";
import type { RoomLight } from "./values.ts";

/**
 * Lampen des Raums sind nur die aus `lights.json`. Ein Eintrag `lights` in einer anderen Datei, etwa neben einem Funkenflug in
 * `emitters.json`, beschreibt den Blitz eines Effekts (effects/roomEffects.ts) und belegt hier keinen Platz.
 */
export const lightRooms = (rooms: Iterable<readonly [string, ComposedRoom]>): RoomLight[] =>
  [...rooms].flatMap(([id, { room: { look, lights }, origins }]) => {
    const own = Object.entries(lights).filter(([name]) => origins.get(`lights.${name}`) === `world3d/${id}/lights.json`);
    return look ? [readLight(id, { look, lights: Object.fromEntries(own) })] : [];
  });

let lit: readonly RoomLight[] = [];
export function setLitRooms(rooms: readonly RoomLight[]): void { lit = rooms; }
export const litRooms = (): readonly RoomLight[] => lit;
