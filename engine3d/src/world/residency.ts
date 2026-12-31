// Welche Räume bereitliegen: reine Rechnung ohne three. Geladen wird nach der Zahl der Wechsel vom Raum aus, in dem man ist,
// also zuerst die Nachbarn, dann deren Nachbarn. In jedem Ring kommt vor, wohin offene Türen führen. Freigegeben wird erst über der Grenze, und nie, was man mit dem nächsten
// Schritt erreicht. Den Ablauf dazu hat roomHost.ts.
import type { Condition, Room } from "@engine/core/schema/index.ts";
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

/** Kommt man jetzt von einem Raum in den anderen? */
export type Open = (from: string, to: string) => boolean;
/** Eine Tür dorthin muss sichtbar sein und ihr `exit.if` gelten. Ohne Tür (`passages`) geht es immer. `holds`: wertet der Kern aus */
export const openWays = (rooms: Rooms, holds: (condition: Condition | undefined) => boolean): Open => (from, to) => {
  const at = rooms.get(from);
  return at !== undefined && (at.world.passages[to] !== undefined || Object.values(at.def.hotspots ?? {}).some(({ exit, visibleIf }) => exit?.room === to && holds(visibleIf) && holds(exit.if)));
};

/** Alle anderen Räume in Ringen: ein Wechsel entfernt, zwei, … Im letzten steht, was kein Weg verbindet. In jedem Ring zuerst, wohin man durch offene Türen kommt. */
export function rings(rooms: Rooms, from: string, open: Open = () => true): string[][] {
  const seen = new Set([from]), reached = new Set([from]), out: string[][] = [];
  for (let last = [from]; ;) {
    const edge = [...new Set(last.flatMap((id) => neighbours(rooms, id)))].filter((id) => !seen.has(id));
    if (!edge.length) break;
    const ways = new Set(last.filter((id) => reached.has(id)).flatMap((id) => neighbours(rooms, id).filter((to) => open(id, to)))), free = edge.filter((id) => ways.has(id));
    for (const id of edge) seen.add(id);
    for (const id of free) reached.add(id);
    out.push((last = [...free, ...edge.filter((id) => !ways.has(id))]));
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

type Sum = { megabytes: number; count: number };
/** Was gehen muss, damit es wieder passt: zuerst, wo man am längsten nicht war, dann das Entfernteste. Zieht es von `sum` ab. */
function leaving({ resident, lastSeen }: Now, kept: ReadonlySet<string>, order: readonly string[], sum: Sum, most: Required<Budget>): string[] {
  const free = resident.filter((r) => !kept.has(r.id)).sort((a, b) => lastSeen(a.id) - lastSeen(b.id) || order.indexOf(b.id) - order.indexOf(a.id)), drop: string[] = [];
  for (const { id, megabytes } of free) {
    if (sum.megabytes <= most.megabytes && sum.count <= most.rooms) break;
    drop.push(id); sum.megabytes -= megabytes; sum.count--;
  }
  return drop;
}

/** `load` in der Reihenfolge, in der sie drankommen */
export function planRooms(now: Now, budget: Budget): { load: string[]; drop: string[] } {
  const { megabytes, rooms } = { rooms: Infinity, ...budget }, { pinned, resident, rings: around, lastSeen, size } = now, [near = []] = around, order = around.flat(), kept = new Set([...pinned, ...(rooms === Infinity ? near : [])]);
  const here = new Set(resident.map((r) => r.id)), sizeOf = (id: string) => size(id) ?? UNKNOWN, sum: Sum = { megabytes: resident.reduce((all, r) => all + r.megabytes, 0), count: resident.length };
  const load = new Set<string>(), coming = (id: string) => { load.add(id); sum.megabytes += sizeOf(id); sum.count++; };
  for (const id of new Set(pinned)) if (!here.has(id)) coming(id);
  const drop = leaving(now, kept, order, sum, { megabytes, rooms });
  // Weiter weg nur, solange alles bleiben darf. Sonst ginge der eine Raum für den anderen, und gleich wieder umgekehrt.
  const fits = (id: string) => !drop.length && sum.count < rooms && sum.megabytes + sizeOf(id) <= megabytes;
  const latest = [...near].sort((a, b) => lastSeen(b) - lastSeen(a));
  for (const id of new Set([...latest, ...order])) if (!here.has(id) && !load.has(id) && (kept.has(id) || fits(id))) coming(id);
  return { load: [...load], drop };
}
