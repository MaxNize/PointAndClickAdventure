// Meldet der Kantenglättung, dass in einem sichtbaren Raum gerade Licht auf- oder abblendet. Im Stand mittelt sie über viele Bilder und hinkte der
// Helligkeit sonst nach (docs/kantenglaettung.md, „Wechselt nur die Farbe“). Flackern, wandernde Sonnen und Farbwelten zählen nicht.
import type { RoomDrives } from "../../world/drives.ts";

/** So viele Bilder gilt es nach dem Ende noch: Der kurze Verlauf braucht sie, bis er selbst beim letzten Stand ist. */
export const AFTER = 8;

type Room = { group: { visible: boolean }; drives: Pick<RoomDrives, "fading"> };

/** Einmal je Bild aufrufen, die Antwort gilt für dieses Bild. */
export function createBlending(rooms: () => Iterable<Room>): () => boolean {
  let left = 0;
  return () => {
    if ([...rooms()].some(({ group, drives }) => group.visible && drives.fading)) left = AFTER + 1;
    return left > 0 && left-- > 0;
  };
}
