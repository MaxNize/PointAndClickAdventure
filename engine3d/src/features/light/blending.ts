// Sagt der Kantenglättung, ob in einem sichtbaren Raum gerade Licht auf- oder abblendet. Im Stand mittelt sie sonst über viele Bilder und hinkte der Helligkeit
// nach (docs/kantenglaettung.md, „Blendet Licht“). Eine wandernde Sonne zählt mit, sie blendet von Stand zu Stand. Flackern, Puls und Farbwelten zählen nicht.
import type { RoomDrives } from "../../world/drives.ts";

type Room = { group: { visible: boolean }; drives: Pick<RoomDrives, "fading"> };

export const blends = (rooms: Iterable<Room>): boolean => [...rooms].some(({ group, drives }) => group.visible && drives.fading);
