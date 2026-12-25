// Orte der Dinge, die gerade jemand in der Hand hält (`gives` in szenen.json, FA-E-41). Es schreibt nur features/director, je Bild
// und Raum. Wer an einem Gegenstand hängt, liest hier, etwa eine getragene Lampe (features/light/carried.ts).
import type { Vector3 } from "three/webgpu";

/** Alles in der Welt. `at`: Ort ohne das Wippen dessen, der ihn trägt. `ahead`: dessen Blickrichtung. Wechselt der Halter, geht sie über null in die neue über. */
export type HeldPlace = { readonly at: Vector3; readonly ahead: Vector3 };
export type HeldPlaces = {
  /** `undefined`: Niemand hält ihn sichtbar. */
  of(room: string, give: string): HeldPlace | undefined;
  put(room: string, give: string, place: HeldPlace | undefined): void;
  /** Der Raum ist nicht mehr zu sehen oder geht. */
  leave(room: string): void;
};

export function createHeldPlaces(): HeldPlaces {
  const rooms = new Map<string, Map<string, HeldPlace>>();
  return {
    of: (room, give) => rooms.get(room)?.get(give),
    put(room, give, place) {
      const known = rooms.get(room) ?? new Map<string, HeldPlace>();
      if (place) known.set(give, place); else known.delete(give);
      rooms.set(room, known);
    },
    leave(room) { rooms.delete(room); },
  };
}
