// Clips aus world3d ohne three: der Abspielkopf eines `clip`-Drives und die Wahl des Clips einer Figur. Die Szene stellt
// nur noch den AnimationMixer auf diese Zeit.
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import type { ClipMode, Room3D } from "./schema.ts";

export type ClipClock = {
  /** `snap`: ohne Lauf gleich ins Endbild */
  set(on: boolean, snap: boolean): void;
  update(dtSec: number): void;
  /** Stelle im Clip in Sekunden */
  readonly time: number;
};

/**
 * `hold`: an = vorwärts bis zum Ende, aus = rückwärts zum Anfang, auch mitten im Lauf. `loop`: läuft, solange es an ist, und
 * bringt die angefangene Runde zu Ende. `once`: läuft bei jedem Einschalten einmal durch und bleibt am Ende stehen.
 */
export function createClipClock(mode: ClipMode, duration: number): ClipClock {
  let on = false, time = 0;
  return {
    get time() { return time; },
    set(next, snap) {
      if (mode === "once" && next && !on) time = 0;
      if (snap) time = next && mode !== "loop" ? duration : 0;
      on = next;
    },
    update(dt) {
      if (mode === "hold") time = Math.min(duration, Math.max(0, time + (on ? dt : -dt)));
      else if (mode === "once") time = on ? Math.min(duration, time + dt) : 0;
      else if (on) time = (time + dt) % duration;
      else if (time > 0) time = time + dt >= duration ? 0 : time + dt;
    },
  };
}

/**
 * Spielstand für `when` unter `actors`: Während einer Zwischensequenz gilt zusätzlich das Flag `szene.<id>`. So spielt Kolben
 * nur im Stück mit großen Gesten, nicht im Parkett vor offenem Vorhang. `marks`: erreichte Marken der Szene (sceneFlags.ts)
 * `clocks` ist dieselbe Map wie im Kern, keine Kopie: Eine Bewegung, die der Sanduhr folgt, liest so in jedem Bild den laufenden Rest.
 */
export const actorState = ({ flags, inventory, clocks, cutscenes }: WorldState & { cutscenes: readonly string[] }, marks: Iterable<string> = []): WorldState =>
  ({ inventory, ...(clocks && { clocks }), flags: new Set([...flags, ...cutscenes.map((id) => `szene.${id}`), ...marks]) });

/** Clip, den eine Figur in diesem Raum statt `idle` oder `talk` zeigt. Der erste Eintrag mit erfüllter Bedingung gilt. */
export const actorClip = (room: Pick<Room3D, "actors">, actor: string, activity: "idle" | "talk", state: WorldState): string | undefined =>
  room.actors[actor]?.clips.find((c) => c.for === activity && (c.when === undefined || evalCondition(c.when, state)))?.clip;
