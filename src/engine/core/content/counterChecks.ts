// Prüfungen der Handlungszähler (FA-E-69, Asset-Vertrag: Handlungszähler). Verweise und nie gesetzte Flags prüft references.ts.
import { findPath } from "../pathfinding/findPath.ts";
import { isAt, placementOf } from "../scene/placement.ts";
import type { CharacterPlacement, ContentError, Counter, Point, Room } from "../schema/index.ts";
import type { WorldState } from "../state/conditions.ts";
import { counterFlag, counterFlags, RESERVED_FLAG } from "../state/counters.ts";
import type { CarriedState, ContentIndex, CounterEntry, RoomEntry } from "./load.ts";
import { MAX_FACTS } from "./dialogExit.ts";
import { flagFact, inEveryWorld } from "./possibleWorlds.ts";
import { collectUses } from "./references.ts";
import type { Uses } from "./uses.ts";

type Add = (code: string, file: string, message: string) => void;
/** Zähler mit seiner Figur und den Räumen, in denen sie Plätze hat. `unclear`: Räume, deren Plätze an zu vielen Bedingungen hängen. */
type Tour = { def: Counter; file: string; figure: string; rooms: RoomEntry[]; unclear: Set<string> };

/**
 * Den Stand von Zähler, Waage, Sanduhr, Brett, Schrittrunde und Zeitspiel führt der Kern. Ein `setFlag` daneben ergäbe eine Station, zu der niemand gegangen ist.
 * `carried` stellt dagegen einen Stand nach, den der Kern schon geführt hat.
 */
function reservedErrors({ flagsSet, flagsCleared }: Uses, carried: CarriedState | undefined, add: Add) {
  const isCarried = (file: string, where: string) => file === carried?.file && where.startsWith(`${carried.where}.`);
  for (const { flag, file, where, via } of [...flagsSet, ...flagsCleared])
    if (via === undefined && RESERVED_FLAG.test(flag) && !isCarried(file, where)) add("content.flag-reserved", file, `${where}: Flag „${flag}“ setzt und löscht nur die Engine. Zähler rücken mit advance weiter und beginnen mit resetCounter neu, Waagen ändern sich mit putOn, takeOff und clearScale, Sanduhren mit startClock und stopClock, Bretter mit openBoard und resetBoard, Schrittrunden mit startTask, stepRound und resetRound, Zeitspiele mit startTiming`);
}

/** Ansehen ist frei (FA-E-69). */
function lookErrors({ counts }: Uses, add: Add) {
  for (const { type, counter, file, where } of counts)
    if (type === "advance" && /(?:^|\.)verbs\.look\./.test(where)) add("counter.look-advances", file, `${where}: Ansehen darf nicht zählen. Nimm advance für „${counter}“ heraus oder gib der Handlung ein anderes Verb`);
}

/** Was an Station `n` über die Flags des Zählers feststeht */
const atStation = (def: Counter, n: number) => new Map(counterFlags(def).map((flag, i) => [flagFact(flag), i < n]));

/**
 * Steht die Figur in `a` und `b` zugleich? Nur wenn in jedem Spielstand, in dem sie im einen Raum steht, auch der andere gilt.
 * Hängen die Plätze an Flags, die nichts miteinander zu tun haben, weiß niemand, ob beide je zusammen gelten.
 * `undefined`: zu viele Bedingungen
 */
function standsTwice({ def, figure }: Tour, n: number, a: RoomEntry, b: RoomEntry): boolean | undefined {
  const stands = ({ def: room }: RoomEntry, world: WorldState) => placementOf(room, figure, world) !== undefined;
  const worlds = inEveryWorld(atStation(def, n), (world) => [stands(a, world), stands(b, world)] as const);
  return worlds && worlds.some(([x, y]) => x && y) && (worlds.every(([x, y]) => !x || y) || worlds.every(([x, y]) => x || !y));
}

/** Erste Station, an der die Figur in beiden Räumen steht */
function firstTwice(tour: Tour, a: RoomEntry, b: RoomEntry): number | undefined {
  for (let n = 0; n <= tour.def.stations; n++) {
    const twice = standsTwice(tour, n, a, b);
    if (twice) return n;
    if (twice === undefined) {
      tour.unclear.add(a.def.id).add(b.def.id);
      return undefined;
    }
  }
  return undefined;
}

/** Gemeldet je Paar von Räumen, an der ersten Station, an der es vorkommt */
function twiceErrors(tour: Tour, add: Add) {
  const { def, file, figure, rooms } = tour;
  for (const [i, a] of rooms.entries())
    for (const b of rooms.slice(i + 1)) {
      const n = firstTwice(tour, a, b);
      if (n === undefined) continue;
      const hint = n === 0 ? "Einer der Plätze braucht eine Bedingung" : `Der Platz im alten Raum braucht zusätzlich { "not": { "flag": "${counterFlag(def.id, n)}" } }`;
      add("counter.figure-twice", file, `${n === 0 ? "Vor der ersten Handlung" : `An Station ${n}`} steht „${figure}“ zugleich in „${a.def.id}“ und „${b.def.id}“. ${hint}`);
    }
}

type Step = { from: CharacterPlacement; to: CharacterPlacement };

/** Wege der Figur in diesem Raum, wenn der Zähler auf Station `n` rückt. Wer sitzt, geht nicht (effects/counter/counter.ts). */
function stepsTo({ def, figure, unclear }: Tour, n: number, room: Room): Step[] {
  const before = atStation(def, n - 1), flag = counterFlag(def.id, n);
  const steps = inEveryWorld(before, (world): Step[] => {
    const next = { ...world, flags: { has: (f: string) => f === flag || world.flags.has(f) } } as unknown as WorldState;
    const from = placementOf(room, figure, world), to = placementOf(room, figure, next);
    return from && to && from.rest === undefined && !isAt(from, to) ? [{ from, to }] : [];
  });
  if (!steps) unclear.add(room.id);
  return steps?.flat() ?? [];
}

const pointOf = ({ x, y }: CharacterPlacement): Point => [x, y];

/** Weshalb die Figur nicht zu Fuß genau an ihren Platz kommt. Ein Ruheplatz liegt neben der Fläche, dort zählt nur ihr Beginn. */
function blocked({ walkable }: Room, { from, to }: Step): string | undefined {
  const path = findPath(walkable, pointOf(from), pointOf(to.rest === undefined ? to : from));
  return path.ok ? undefined : path.error.message;
}

/** Der Weg endete am Rand der Fläche, und beim Flag spränge die Figur an ihren Platz. Gemeldet je Paar von Plätzen. */
function unreachableErrors(tour: Tour, add: Add) {
  const { def, figure, rooms } = tour, told = new Set<string>();
  for (const { def: room, file } of rooms)
    for (let n = 1; n <= def.stations; n++)
      for (const step of stepsTo(tour, n, room)) {
        const place = (p: CharacterPlacement) => `characters.${room.characters!.indexOf(p)}`;
        const way = `${place(step.from)} nach ${place(step.to)}`, reason = blocked(room, step);
        if (reason === undefined || told.has(`${file} ${way}`)) continue;
        told.add(`${file} ${way}`);
        add("counter.station-unreachable", file, `„${figure}“ kommt an Station ${n} von „${def.id}“ nicht zu Fuß von ${way}: ${reason}. Beide Plätze gehören in die begehbare Fläche`);
      }
}

/** Was die Prüfung nicht durchspielen kann, gilt weder als gut noch als Fehler der Plätze. Gemeldet einmal je Zähler. */
function unclearErrors({ file, figure, unclear }: Tour, add: Add) {
  if (unclear.size === 0) return;
  const names = [...unclear].map((id) => `„${id}“`).join(", ");
  add("counter.conditions-too-many", file, `Die Plätze von „${figure}“ in ${names} hängen an zu vielen Bedingungen, deshalb bleibt offen, ob sie zusammenpassen. Bis zu ${MAX_FACTS} verschiedene Flags und Gegenstände je zwei Räume gehen immer, die des Zählers zählen nicht mit`);
}

function tourOf(content: ContentIndex, { def, file }: CounterEntry): Tour | undefined {
  const { figure } = def;
  if (figure === undefined) return undefined;
  return { def, file, figure, unclear: new Set(), rooms: [...content.rooms.values()].filter((r) => r.def.characters?.some((p) => p.character === figure)) };
}

export function counterErrors(content: ContentIndex, carried?: CarriedState): ContentError[] {
  const errors: ContentError[] = [], uses = collectUses(content);
  const add: Add = (code, file, message) => errors.push({ code, file, message });
  reservedErrors(uses, carried, add);
  lookErrors(uses, add);
  for (const entry of content.counters.values()) {
    const tour = tourOf(content, entry);
    if (!tour) continue;
    twiceErrors(tour, add);
    unreachableErrors(tour, add);
    unclearErrors(tour, add);
  }
  return errors;
}
