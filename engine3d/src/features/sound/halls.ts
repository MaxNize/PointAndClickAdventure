// Setzt den fertigen Nachhall der Räume ins Mischpult.
import type { Bank } from "./bank.ts";
import type { RoomCues } from "./cues.ts";
import type { Mixer } from "./mixer.ts";

/** Höchstens einer je Bild, alle fünf zugleich hielten es rund 100 ms an. */
export function nextHall(rooms: Iterable<{ room: { id: string }; cues: RoomCues; hall: boolean }>, mixer: Mixer, bank: Bank): void {
  for (const r of rooms) {
    const clip = !r.hall && r.cues.hall ? bank.get(r.cues.hall.def.sound)?.[0] : undefined;
    if (clip) { mixer.setHall(r.room.id, clip, r.cues.hall!.def.gain); r.hall = true; return; }
  }
}
