// Platz einer Figur in ihrem Raum, wenn room.json mehrere nennt (FA-E-49): Ihr einer Körper zieht um, sobald ein anderer Eintrag gilt.
import { homeOf } from "@engine/core/scene/placement.ts";
import type { Room } from "@engine/core/schema/index.ts";
import type { WorldState } from "@engine/core/state/conditions.ts";

export type Seat = {
  /** Nach jeder Änderung am Spielstand: Gilt jetzt ein anderer Eintrag? */
  look(): void;
  /** Zieht um, wenn es ansteht. Solange eine Szene die Figur führt (`free` false), bleibt der Umzug vorgemerkt. `snap`: Niemand sieht sie, sie steht sofort dort. */
  settle(free: boolean, snap?: boolean): void;
};

export function createSeat(def: Room, character: string, state: WorldState, move: (snap: boolean) => void): Seat {
  let last = homeOf(def, character, state), due = false;
  return {
    look() { const now = homeOf(def, character, state); due ||= now !== last; last = now; },
    settle(free, snap = false) { if (due && free) { due = false; move(snap); } },
  };
}
