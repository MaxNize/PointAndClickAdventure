// Nasser Boden (`floor.wet` in world3d): füllt die Nässekarte eines Raums aus Flags, Mopp und Füßen. Was nass ist, folgt immer aus dem
// Spielstand, die Karte zeigt nur den Weg dorthin. Gezeichnet wird sie in der Bildkette (render/floorMap.ts).
import type { Feature } from "../../world/context.ts";
import { createWetRoom } from "./room.ts";

const wet: Feature = (ctx) => ({
  room: (room) => (room.world.floor?.wet ? createWetRoom(ctx, room, room.world.floor.polish, room.world.floor.wet) : undefined),
  dispose() {},
});
export default wet;
