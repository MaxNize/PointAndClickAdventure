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
  /** Zählt mit jedem Wechsel der Farbwelt hoch, nur in Räumen, die ihr folgen */
  palette?(): number;
  /** Bereitet den Raum vor, auch wenn ihn niemand sieht, und beginnt eine Aufnahme. `next` macht einen Schritt. */
  shoot(): Portions;
};
export type Mirrors = {
  enter(room: MirrorRoom): void;
  /** Bricht auch eine laufende Aufnahme des Raums ab, auch seine erste. */
  leave(room: string): void;
  /** Erste Aufnahme eines Raums, für das Aufwärmen */
  first(room: string): Portions | undefined;
  /** Jedes Bild. `active`: der Raum mit Lio */
  update(active: string): void;
  /** Während einer Fahrt ruht alles. */
  pause(on: boolean): void;
};

/** Was man einem Raum an Licht ansieht, als Zahlen von 0 bis 1, dazu die Zählung der Farbwelt. Flackern zählt nicht, ebenso wenig, was jemand trägt: In der Aufnahme fehlt es (shoot.ts). */
export function lookOf({ values, drives, palette }: Pick<MirrorRoom, "values" | "drives" | "palette">): number[] {
  const steady = { lightLevel: (name: string) => drives.lightLevel(name, true) };
  return [...values.lights.filter((l) => carriedOf(l) === undefined).map((l) => lampLevel(values, steady, l)), ...drives.shown.values(), ...(palette ? [palette()] : [])];
}
const apart = (a: readonly number[], b: readonly number[]) => (a.length !== b.length ? 1 : a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i]!)), 0));

export function createMirrors(rooms: readonly MirrorRoom[] = []): Mirrors {
  type State = { room: MirrorRoom; /** Stand der letzten Aufnahme, ohne: noch keine */ taken?: number[]; /** Stand beim letzten Blick */ seen: number[]; calm: number; /** Es fehlt noch die Aufnahme, wenn alles steht */ last: boolean };
  const of = new Map<string, State>(), enter = (room: MirrorRoom) => void of.set(room.values.room, { room, seen: [], calm: 0, last: false });
  rooms.forEach(enter);
  /** Es gibt nur ein Ziel zum Aufnehmen, also läuft immer höchstens eine Aufnahme. `first`: die erste ihres Raums, sie führt das Aufwärmen */
  type Shot = { of: State; work: Portions; first: boolean; over: boolean };
  let shot: Shot | undefined, paused = false, frame = 0, turn = 0;

  const begin = (s: State, first: boolean): Shot => { s.taken = lookOf(s.room); return (shot = { of: s, work: s.room.shoot(), first, over: false }); };
  /** Gibt das Ziel frei, gleich ob die Aufnahme fertig ist, scheitert oder ihr Raum geht. */
  const end = (s: Shot) => { s.over = true; shot = undefined; };
  /** Ein Schritt der laufenden Aufnahme, `false`, wenn es der letzte war */
  const step = (s: Shot): boolean => {
    let more = false;
    try { more = s.work.next(); } finally { if (!more) end(s); }
    if (!more && s.first) s.of.seen = s.of.taken!;
    return more;
  };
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
    leave(room) { if (shot && shot.of === of.get(room)) end(shot); of.delete(room); },
    first(room) {
      const s = of.get(room);
      let mine: Shot | undefined;
      return s && {
        next() {
          if (mine?.over || of.get(room) !== s) return false;
          mine ??= shot ? undefined : begin(s, true);
          if (mine) return step(mine);
          // Erst wird fertig, was schon läuft. Wer es begann, ruht vielleicht gerade für diesen Raum, also geht es hier weiter.
          step(shot!);
          return true;
        },
      };
    },
    update(active) {
      if (paused || shot?.first) return;
      if (shot) { step(shot); return; }
      if (frame++ % EVERY) return;
      const next = pick(active);
      if (next) begin(next, false);
    },
    pause(on) { paused = on; },
  };
}
