// Hält die Spiegelung jedes Raums auf dem Stand, den man sieht: Schaltet dort Licht oder verschwindet ein Teil, wird der Raum
// neu aufgenommen, ein kleiner Schritt je Bild und nie während einer Fahrt. Neu aufnehmen statt Aufnahmen je Lichtschicht zu
// mischen: Das kostet je Raum nur eine Aufnahme Speicher und zeigt auch, was sich bewegt hat (Vorhang, Himmel, offenes Tor).
import type { Portions } from "../../world/context.ts";
import type { RoomDrives } from "../../world/drives.ts";
import { lampLevel } from "./levels.ts";
import { carriedOf } from "./shared.ts";
import type { RoomLight } from "./values.ts";

/** Ab dieser Änderung einer Lampe (1 = ganz an) lohnt eine neue Aufnahme */
const NOTICE = 0.08;
/** So oft wird nachgesehen (Bilder), je Mal im Raum mit Lio und in einem anderen */
const EVERY = 3;
/** So viele Blicke ohne Änderung, dann kommt die letzte Aufnahme: Vorhang und Tor bewegen sich länger, als das Licht blendet. */
const CALM = 40;

export type MirrorRoom = {
  values: RoomLight;
  drives: Pick<RoomDrives, "lightLevel" | "shown">;
  /** Wandert die Sonne? Dann wartet die Aufnahme, bis sie steht: Schatten und Aufnahme zugleich wären zu viel. */
  gliding?(): boolean;
  /** Bereitet den Raum vor, auch wenn ihn niemand sieht, und beginnt eine Aufnahme. `next` macht einen Schritt. */
  shoot(): Portions;
};
export type Mirrors = {
  enter(room: MirrorRoom): void;
  /** Bricht auch eine laufende Aufnahme des Raums ab. */
  leave(room: string): void;
  /** Erste Aufnahme eines Raums, für das Aufwärmen */
  first(room: string): Portions | undefined;
  /** Jedes Bild. `active`: der Raum mit Lio */
  update(active: string): void;
  /** Während einer Fahrt ruht alles. */
  pause(on: boolean): void;
};

/** Was man einem Raum an Licht ansieht, als Zahlen von 0 bis 1. Flackern zählt nicht, ebenso wenig, was jemand trägt: In der Aufnahme fehlt es (shoot.ts). */
export function lookOf({ values, drives }: Pick<MirrorRoom, "values" | "drives">): number[] {
  const steady = { lightLevel: (name: string) => drives.lightLevel(name, true) };
  return [...values.lights.filter((l) => carriedOf(l) === undefined).map((l) => lampLevel(values, steady, l)), ...drives.shown.values()];
}
const apart = (a: readonly number[], b: readonly number[]) => (a.length !== b.length ? 1 : a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i]!)), 0));

export function createMirrors(rooms: readonly MirrorRoom[] = []): Mirrors {
  type State = { room: MirrorRoom; /** Stand der letzten Aufnahme, ohne: noch keine */ taken?: number[]; /** Stand beim letzten Blick */ seen: number[]; calm: number; /** Es fehlt noch die Aufnahme, wenn alles steht */ last: boolean };
  const of = new Map<string, State>(), enter = (room: MirrorRoom) => void of.set(room.values.room, { room, seen: [], calm: 0, last: false });
  rooms.forEach(enter);
  let work: Portions | undefined, owner: object | undefined, paused = false, frame = 0, turn = 0;

  const begin = (s: State): Portions => { s.taken = lookOf(s.room); return s.room.shoot(); };
  /** Muss dieser Raum jetzt neu aufgenommen werden? `eager`: auch schon, während er sich noch ändert */
  const due = (s: State, eager: boolean) => {
    if (!s.taken) return false;
    const now = lookOf(s.room), moved = apart(now, s.seen) > 1e-3;
    s.seen = now;
    s.calm = moved ? 0 : s.calm + 1;
    if (moved) s.last = true;
    if (apart(now, s.taken) > NOTICE && (eager || !moved)) return true;
    if (!s.last || s.calm < CALM) return false;
    s.last = false;
    return true;
  };
  /** Der Raum mit Lio geht vor, die anderen kommen reihum dran. */
  const pick = (active: string): State | undefined => {
    const here = of.get(active), others = [...of.values()].filter((s) => s !== here), other = others[turn++ % Math.max(1, others.length)];
    if (here && due(here, !here.room.gliding?.())) return here;
    return other && due(other, false) ? other : undefined;
  };
  return {
    enter,
    leave(room) { const s = of.get(room); of.delete(room); if (s && owner === s) work = owner = undefined; },
    first(room) {
      const s = of.get(room), me = {};
      if (!s) return undefined;
      let own: Portions | undefined;
      return {
        next() {
          // Es gibt nur ein Ziel zum Aufnehmen: Erst wird fertig, was schon läuft.
          if (of.get(room) !== s) { if (owner === me) owner = undefined; return false; }
          if (owner && owner !== me) return true;
          owner = me;
          own ??= begin(s);
          if (own.next()) return true;
          s.seen = s.taken!; owner = undefined;
          return false;
        },
      };
    },
    update(active) {
      if (paused || (owner && !work)) return;
      if (work) { if (!work.next()) { work = undefined; owner = undefined; } return; }
      if (frame++ % EVERY) return;
      const next = pick(active);
      if (next) { owner = next; work = begin(next); }
    },
    pause(on) { paused = on; },
  };
}
