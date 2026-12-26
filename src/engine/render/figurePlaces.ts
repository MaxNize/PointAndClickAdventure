// Figuren mit mehreren Plätzen (FA-E-49): Gilt nach einem Flag- oder Inventarwechsel ein anderer Eintrag, steht die Figur
// dort. Ob sie überhaupt im Raum ist, entscheidet wie bisher der Aufbau beim Betreten (`buildRoomScene`).
import type { Runtime } from "../core/runtime/runtime.ts";
import { placementsOf } from "../core/scene/placement.ts";
import type { PlaceActor } from "./roomSvg.ts";

export function bindPlaces(place: PlaceActor, runtime: Pick<Runtime, "state" | "events" | "content">): () => void {
  const sync = () => {
    const { state, content } = runtime, room = content.rooms.get(state.room)?.def;
    if (!room) return;
    for (const p of placementsOf(room, state)) {
      const actor = `figur-${p.character}`, several = room.characters!.filter((c) => c.character === p.character).length > 1;
      if (several && !state.figures.has(actor)) place(actor, { x: p.x, y: p.y, facing: p.facing });
    }
  };
  const offs = [runtime.events.on("flagChanged", sync), runtime.events.on("inventoryChanged", sync)];
  return () => offs.forEach((off) => off());
}
