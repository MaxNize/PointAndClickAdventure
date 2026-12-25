// Welche Räume bereitliegen: reine Rechnung ohne three. Geladen wird nach der Zahl der Wechsel vom Raum aus, in dem man ist,
// also zuerst die Nachbarn, dann deren Nachbarn. Freigegeben wird erst über der Grenze, und nie, was man mit dem nächsten
// Schritt erreicht. Den Ablauf dazu hat roomHost.ts.
import type { Room } from "@engine/core/schema/index.ts";
import type { Room3D } from "./schema.ts";

/** `rooms` senkt für Tests die Zahl der Räume. Dann gehen auch Nachbarn. */
export type Budget = { megabytes: number; rooms?: number };
/** Belegter Grafikspeicher, ab dem Räume gehen. Gilt auf jedem Rechner gleich (docs/raeume.md). */
export const BUDGET: Budget = { megabytes: 2048 };
/** So viel (MB) gilt für einen Raum, den noch niemand gemessen hat. */
const UNKNOWN = 100;

type Rooms = ReadonlyMap<string, { def: Pick<Room, "hotspots">; world: Pick<Room3D, "passages"> }>;
/** Räume, in die man von hier direkt kommt, auch durch verschlossene Türen und ohne Tür (`passages`) */
export function neighbours(rooms: Rooms, from: string): string[] {
  const at = rooms.get(from);
  const exits = Object.values(at?.def.hotspots ?? {}).flatMap(({ exit }) => (exit ? [exit.room] : []));
  return [...new Set([...exits, ...Object.keys(at?.world.passages ?? {})])].filter((id) => id !== from && rooms.has(id));
}

/** Alle anderen Räume in Ringen: ein Wechsel entfernt, zwei, … Im letzten steht, was kein Weg verbindet. */
export function rings(rooms: Rooms, from: string): string[][] {
  const seen = new Set([from]), out: string[][] = [];
  for (let edge = neighbours(rooms, from); edge.length; edge = [...new Set(edge.flatMap((id) => neighbours(rooms, id)))].filter((id) => !seen.has(id))) {
    for (const id of edge) seen.add(id);
    out.push(edge);
  }
  const rest = [...rooms.keys()].filter((id) => !seen.has(id));
  return rest.length ? [...out, rest] : out;
}

export type Resident = { id: string; /** gemessen, sonst geschätzt */ megabytes: number };
export type Now = {
  /** Aktiver Raum, beide einer Fahrt, ein gewünschter. Die gibt niemand frei. */
  pinned: readonly string[];
  /** Räume, die stehen oder gerade kommen */
  resident: readonly Resident[];
  rings: readonly (readonly string[])[];
  /** Wann man zuletzt dort war, höher ist später, sonst 0 */
  lastSeen(id: string): number;
  /** Gemessene Größe von früher (MB) */
  size(id: string): number | undefined;
};

/** `load` in der Reihenfolge, in der sie drankommen. `drop`: zuerst, wo man am längsten nicht war, dann das Entfernteste. */
export function planRooms({ pinned, resident, rings: around, lastSeen, size }: Now, { megabytes, rooms = Infinity }: Budget): { load: string[]; drop: string[] } {
  const near = around[0] ?? [], kept = new Set([...pinned, ...(rooms === Infinity ? near : [])]), order = around.flat(), away = (id: string) => order.indexOf(id);
  let total = resident.reduce((sum, r) => sum + r.megabytes, 0), count = resident.length;
  const drop: string[] = [], load: string[] = [], here = new Set(resident.map((r) => r.id));
  const leaving = resident.filter((r) => !kept.has(r.id)).sort((a, b) => lastSeen(a.id) - lastSeen(b.id) || away(b.id) - away(a.id));
  const coming = (id: string) => { load.push(id); total += size(id) ?? UNKNOWN; count++; };
  for (const id of pinned) if (!here.has(id) && !load.includes(id)) coming(id);
  for (const { id, megabytes: own } of leaving) {
    if (total <= megabytes && count <= rooms) break;
    drop.push(id); total -= own; count--;
  }
  const latest = [...near].sort((a, b) => lastSeen(b) - lastSeen(a));
  for (const id of [...latest, ...around.slice(1).flat()]) {
    if (here.has(id) || load.includes(id)) continue;
    // Weiter weg nur, solange alles bleiben darf. Sonst ginge der eine Raum für den anderen, und gleich wieder umgekehrt.
    if (kept.has(id) || (!drop.length && count < rooms && total + (size(id) ?? UNKNOWN) <= megabytes)) coming(id);
  }
  return { load, drop };
}
