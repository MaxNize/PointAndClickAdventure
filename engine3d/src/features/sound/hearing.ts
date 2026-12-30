// Wie gut man einen Raum gerade hört. Durch die Tür dringt etwas, durch eine geschlossene wenig. Ohne Tür (world3d,
// `passages`) hört man nur den Raum, der zu sehen ist, mit einer Blende gehen beide im selben Takt aus und an, und ein Schnitt
// bricht den alten mitten im Klang ab.
import { calmMotion } from "../../app/motion.ts";
import type { SceneEvents } from "../../world/context.ts";
import { doorBetween, doorFrom } from "../../world/doors.ts";
import type { Stage } from "../../world/stage.ts";
import { DOOR_OPEN, DOOR_SHUT } from "./cues.ts";
import type { Hearing } from "./mixer.ts";

/** Dauer eines Schnitts: für das Ohr sofort, aber ohne Knacken */
export const CUT_SEC = 0.03;

/** Schneidet es an dieser Tür: immer (`how`) oder diesmal nach einer Abblende? */
const cuts = (door: { how?: unknown }, how: "blende" | "schnitt" | undefined) => door.how !== undefined || how === "schnitt";

/**
 * Was man an der Tür hört: bei der Fahrt erst auf, am Ende zu. Schneidet die Tür (`how`), fiele beides in ein Bild, dann nur zu.
 * Ein Schnitt an einer Tür ohne `how` kommt nach einer Abblende (world/darkEnd.ts) und klingt genauso: Man ist schon durch.
 * Die Blende aus „Bewegung verringern“ klingt wie die Fahrt oder der Schnitt, den sie ersetzt. Ohne Tür, bei einer anderen Blende
 * und in einem Durchgang, der immer offen steht, gibt es keine Klinke.
 */
export function doorSound(worlds: Stage["worlds"], { phase, from, to, passage }: SceneEvents["transit"], calm: boolean = calmMotion()): typeof DOOR_OPEN | typeof DOOR_SHUT | undefined {
  const door = doorFrom(worlds, from, to);
  if (!door || door.open) return undefined;
  const how = passage?.how;
  if (how === "blende" && !calm) return undefined;
  if (phase === "end") return DOOR_SHUT;
  return phase === "start" && !cuts(door, how) ? DOOR_OPEN : undefined;
}

export function createHearing(stage: Pick<Stage, "active" | "worlds">) {
  let ride: SceneEvents["transit"] | undefined, cut = false;
  /** Dauer des Wechsels in Sekunden, `undefined` für die übliche */
  const length = () => (cut ? CUT_SEC : ride?.passage?.ms === undefined ? undefined : ride.passage.ms / 2000);
  /** Beide Räume an der Tür, durch die es gerade geht */
  const atDoor = (id: string) => ride !== undefined && !ride.passage && (id === ride.from || id === ride.to);
  /** Die Blende hat begonnen: Der alte Raum verklingt, bis es schwarz ist. */
  const closing = () => ride?.phase === "start" && ride.passage?.how === "blende";
  const joined = (a: string, b: string) => doorBetween(stage.worlds, a, b) !== undefined;
  const follow = (e: SceneEvents["transit"]) => {
    // Ein Schnitt ist vorbei, bevor das Mischpult im selben Bild fragt. Gemerkt bleibt er bis `done`.
    if (e.phase === "threshold" && e.passage?.how === "schnitt") cut = true;
    // Solange der neue Raum noch lädt (`wait`), klingt der alte weiter.
    ride = e.phase === "end" || e.phase === "wait" ? undefined : e;
  };
  return {
    ride: follow,
    /** Wie `ride`, dazu die Klinke: auf im alten Raum `here`, solange man ihn noch hört, zu im neuen. Bei einer Blende verklingt das Aufgehen so mit dem alten Raum. */
    through(e: SceneEvents["transit"], knock: (name: typeof DOOR_OPEN | typeof DOOR_SHUT, here: string, beyond: string) => void) {
      const name = doorSound(stage.worlds, e);
      if (name === DOOR_OPEN) knock(name, e.from, e.to);
      follow(e);
      if (name === DOOR_SHUT) knock(name, e.to, e.from);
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
