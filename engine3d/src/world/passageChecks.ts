// Prüft Raumwechsel ohne Tür (world3d, `passages`): Für jeden Wechsel, den der Inhalt kennt, gibt es eine Tür oder einen
// Eintrag, und jeder Eintrag nennt einen Raum. Wer wohin wechselt, sagt roomChanges.ts.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Room } from "@engine/core/schema/index.ts";
import { doorBetween } from "./doors.ts";
import { suggest, type Issue } from "./issues.ts";
import { roomChanges } from "./roomChanges.ts";
import type { Room3D } from "./schema.ts";

type Worlds = ReadonlyMap<string, Room3D>;
type Hotspot = NonNullable<Room["hotspots"]>[string];

/** Ausgänge ohne Tür, obwohl der Raum dahinter eine hierher hat: Die Tür ist nur halb eingetragen. */
export function halfDoors(room: Room3D, exits: readonly (readonly [string, Hotspot])[], worlds: Worlds, defs: ReadonlyMap<string, Room>): string[] {
  const back = (to: string) => Object.keys(worlds.get(to)?.doors ?? {}).some((h) => defs.get(to)?.hotspots?.[h]?.exit?.room === room.id);
  return exits.filter(([h, { exit }]) => !room.doors[h] && !room.passages[exit!.room] && back(exit!.room)).map(([h]) => h);
}

type Content = Pick<ContentIndex, "rooms" | "dialogs" | "cutscenes" | "items" | "counters" | "scales" | "clocks" | "boards" | "rounds" | "epilogs" | "timings">;
const issue = (from: string, to: string, code: string, message: string): Issue => ({ level: "error", code, file: `world3d/${from}/base.json`, path: `passages.${to}`, message });

/** Einträge, die keinen anderen Raum nennen */
function unknown(id: string, to: string, rooms: Content["rooms"]): Issue[] {
  const hint = "Der Schlüssel ist der Raum, in den es geht";
  if (to === id) return [issue(id, to, "room3d.passage-unknown", `ist der Raum selbst. ${hint}`)];
  if (rooms.has(to)) return [];
  return [issue(id, to, "room3d.passage-unknown", `den Raum gibt es in content3d nicht. ${hint}. ${suggest(to, [...rooms.keys()].filter((r) => r !== id))}`)];
}

export function checkPassages(worlds: Worlds, content: Content): Issue[] {
  const defs = new Map([...content.rooms].map(([id, r]) => [id, r.def]));
  /** Eine angefangene Tür meldet doorChecks.ts, und nur sie. */
  const doorBegun = (room: Room3D, to: string) => {
    const exits = Object.entries(defs.get(room.id)?.hotspots ?? {}).filter(([, h]) => h.exit?.room === to);
    return exits.some(([h]) => room.doors[h]) || halfDoors(room, exits, worlds, defs).length > 0;
  };
  /** Fehlt ein Raum ganz, meldet das schon jemand anderes. */
  const open = (from: string, to: string) => {
    const room = worlds.get(from);
    return room !== undefined && worlds.has(to) && !room.passages[to] && !doorBetween(worlds, from, to) && !doorBegun(room, to);
  };
  return [
    ...[...worlds].flatMap(([id, room]) => Object.keys(room.passages).flatMap((to) => unknown(id, to, content.rooms))),
    ...roomChanges(content).filter(({ from, to }) => open(from, to)).map(({ from, to, where }) => issue(from, to, "room3d.passage-missing",
      `${where} führt nach „${to}“, aber es gibt weder eine Tür dorthin noch diesen Eintrag. Erwartet { "how": "blende", "ms": 800 } oder { "how": "schnitt" }`)),
  ];
}
