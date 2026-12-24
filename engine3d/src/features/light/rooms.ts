// Räume mit eigenen Lichtwerten: jeder Raum des gewählten Spiels, dessen Dateien ein `look` haben. Alle anderen behalten das
// Graukastenlicht (world/greyLight.ts) und haben kein Hauptlicht. Gesetzt wird die Liste einmal, bevor die Bühne entsteht: im
// Spiel von app/roomLight.ts, in Node von world/testWorld.ts.
import type { ComposedRoom } from "../../world/room3d.ts";
import type { Emitter, Light } from "../../world/schema.ts";
import { readLight } from "./shared.ts";
import type { RoomLight } from "./values.ts";

/**
 * Lampen des Raums sind nur die aus `lights.json`. Ein Eintrag `lights` in einer anderen Datei, etwa neben einem Funkenflug in
 * `emitters.json`, beschreibt den Blitz eines Effekts (effects/roomEffects.ts) und belegt hier keinen Platz.
 */
export const ownLamps = (id: string, { room, origins }: ComposedRoom): Record<string, Light> =>
  Object.fromEntries(Object.entries(room.lights).filter(([name]) => origins.get(`lights.${name}`) === `world3d/${id}/lights.json`));

/** Effekte, die eine Lampe mitbringen (`flash` oder `lamp` in effects/types.ts). Ihre Werte liest roomEffects.ts aus `lights.<Name des Effekts>`. Ein Test vergleicht die Liste mit den gebauten Effekten. */
export const FLASHING: ReadonlySet<Emitter["effect"]> = new Set(["sparks", "firework"]);

export const lightRooms = (rooms: Iterable<readonly [string, ComposedRoom]>): RoomLight[] =>
  [...rooms].flatMap(([id, composed]) => (composed.room.look ? [readLight(id, { look: composed.room.look, lights: ownLamps(id, composed) })] : []));

let lit: readonly RoomLight[] = [];
export function setLitRooms(rooms: readonly RoomLight[]): void { lit = rooms; }
export const litRooms = (): readonly RoomLight[] => lit;
