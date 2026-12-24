// Wie gut man einen Raum gerade hört. Durch die Tür dringt etwas, durch eine geschlossene wenig. Ohne Tür (world3d,
// `passages`) hört man nur den Raum, der zu sehen ist, mit einer Blende gehen beide im selben Takt aus und an, und ein Schnitt
// bricht den alten mitten im Klang ab.
import type { SceneEvents } from "../../world/context.ts";
import { doorBetween } from "../../world/doors.ts";
import type { Stage } from "../../world/stage.ts";
import type { Hearing } from "./mixer.ts";

/** Dauer eines Schnitts: für das Ohr sofort, aber ohne Knacken */
export const CUT_SEC = 0.03;

export function createHearing(stage: Pick<Stage, "active" | "worlds">) {
  let ride: SceneEvents["transit"] | undefined, cut = false;
  /** Dauer des Wechsels in Sekunden, `undefined` für die übliche */
  const length = () => (cut ? CUT_SEC : ride?.passage?.ms === undefined ? undefined : ride.passage.ms / 2000);
  /** Beide Räume an der Tür, durch die es gerade geht */
  const atDoor = (id: string) => ride !== undefined && !ride.passage && (id === ride.from || id === ride.to);
  /** Die Blende hat begonnen: Der alte Raum verklingt, bis es schwarz ist. */
  const closing = () => ride?.phase === "start" && ride.passage?.how === "blende";
  const joined = (a: string, b: string) => doorBetween(stage.worlds, a, b) !== undefined;
  return {
    ride(e: SceneEvents["transit"]) {
      // Ein Schnitt ist vorbei, bevor das Mischpult im selben Bild fragt. Gemerkt bleibt er bis `done`.
      if (e.phase === "threshold" && e.passage?.how === "schnitt") cut = true;
      ride = e.phase === "end" ? undefined : e;
    },
    /** Das Bild ist gemischt */
    done() { cut = false; },
    of(id: string): Hearing {
      const here = stage.active.id;
      if (id === here) return closing() ? "off" : "open";
      if (atDoor(id)) return "door";
      return joined(here, id) ? "shut" : "off";
    },
    get seconds() { return length(); },
    /** So lange verklingt eine Schleife, die der Wechsel beendet, sonst `usual` */
    fade: (usual: number) => length() ?? usual,
  };
}
