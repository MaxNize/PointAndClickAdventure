// Räume mit eigenen Lichtwerten: jeder Raum des gewählten Spiels, dessen Dateien ein `look` haben. Alle anderen behalten das
// Graukastenlicht (world/greyLight.ts) und haben kein Hauptlicht. Gesetzt wird die Liste einmal, bevor die Bühne entsteht: im
// Spiel von app/roomLight.ts, in Node von world/testWorld.ts.
import type { ComposedRoom } from "../../world/room3d.ts";
import type { Palettes } from "../../world/palettes.ts";
import type { Emitter, Light } from "../../world/schema.ts";
import { withPalette } from "./palette.ts";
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
  [...rooms].flatMap(([id, composed]) => (composed.room.look ? [withPalette(readLight(id, { look: composed.room.look, lights: ownLamps(id, composed) }), composed.room.look.palette)] : []));

const NONE: Palettes = { palettes: new Map(), rules: [] };
let lit: readonly RoomLight[] = [], palettes = NONE;
/** `all`: Farbwelten des Spiels, die Demo hat keine */
export function setLitRooms(rooms: readonly RoomLight[], all = NONE): void { lit = rooms; palettes = all; }
export const litPalettes = (): Palettes => palettes;
export const litRooms = (): readonly RoomLight[] => lit;
