// Wie gut man einen Raum gerade hört. Durch die Tür dringt etwas, durch eine geschlossene wenig. Ohne Tür (world3d,
// `passages`) hört man nur den Raum, der zu sehen ist, und mit einer Blende gehen beide im selben Takt aus und an.
import type { SceneEvents } from "../../world/context.ts";
import { doorBetween } from "../../world/doors.ts";
import type { Stage } from "../../world/stage.ts";
import type { Hearing } from "./mixer.ts";

export function createHearing(stage: Pick<Stage, "active" | "worlds">) {
  let ride: SceneEvents["transit"] | undefined;
  /** Beide Räume an der Tür, durch die es gerade geht */
  const atDoor = (id: string) => ride !== undefined && !ride.passage && (id === ride.from || id === ride.to);
  /** Die Blende hat begonnen: Der alte Raum verklingt, bis es schwarz ist. */
  const closing = () => ride?.phase === "start" && ride.passage?.how === "blende";
  const joined = (a: string, b: string) => doorBetween(stage.worlds, a, b) !== undefined;
  return {
    ride(e: SceneEvents["transit"]) { ride = e.phase === "end" ? undefined : e; },
    of(id: string): Hearing {
      const here = stage.active.id;
      if (id === here) return closing() ? "off" : "open";
      if (atDoor(id)) return "door";
      return joined(here, id) ? "shut" : "off";
    },
    /** Dauer des Wechsels in Sekunden, `undefined` für die übliche */
    get seconds(): number | undefined { return ride?.passage?.ms === undefined ? undefined : ride.passage.ms / 2000; },
  };
}
