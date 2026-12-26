// Zustände eines Assets aus world3d und content3d, für jeden Raum und jedes Asset gleich. Ohne Browser, damit es in
// Node prüfbar ist. Die Werte rechnet createRoomDrives, dieselbe Rechnung wie im Spiel.
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { subConditions } from "@engine/core/state/conditions.ts";
import { createRoomDrives, type RoomDrives } from "../world/drives.ts";
import { namedNodes } from "../world/roomChecks.ts";
import type { Drive, Room3D } from "../world/schema.ts";

export type WorldRoom = { room: Room3D; def: Room };
export type WorldStates = {
  /** `start` und je ein Zustand für jedes Flag, das an diesem Asset etwas ändert. `nodes`: Knotennamen des Assets. */
  list(asset: string, nodes: readonly string[]): string[];
  /** Rechnet den Raum in diesem Zustand aus. Unbekanntes ist ein Fehler mit den Möglichkeiten. */
  evaluate(asset: string, state: string, seconds: number): RoomDrives;
};

const START = "start";
/** Flags und Gegenstände einer Bedingung mit vollem Namen. */
const atoms = (c: Condition): string[] => ("flag" in c ? [c.flag] : "hasItem" in c ? [c.hasItem] : subConditions(c).flatMap(atoms));
/** Kurzname: `werkstatt.presse-repariert` → `presse-repariert`. */
const short = (name: string) => name.slice(name.lastIndexOf(".") + 1);

export function createWorldStates(rooms: readonly WorldRoom[]): WorldStates {
  const of = (asset: string) => rooms.filter(({ room }) => room.assets.some((a) => a.id === asset));
  /** Bedingung je Teil und Signal, Schlüssel wie in namedNodes. */
  const conditions = ({ room, def }: WorldRoom) => new Map<string, Condition>([
    ...Object.entries(def.parts ?? {}).flatMap(([n, p]): [string, Condition][] => (p.visibleIf ? [[`parts.${n}`, p.visibleIf]] : [])),
    ...Object.entries(room.signals).map(([n, s]): [string, Condition] => [`signals.${n}`, s.when]),
  ]);
  const names = (r: WorldRoom) => [...new Set([...conditions(r).values()].flatMap(atoms))];

  /** Teile und Signale, deren Drives einen Knoten dieses Assets treffen, auch über Bewegung und Phase. */
  function touching({ room }: WorldRoom, nodes: readonly string[]): Set<string> {
    const mine = new Set(namedNodes(room).filter((n) => nodes.includes(n.node)).map((n) => n.key)), keys = new Set([...mine].filter((k) => /^(parts|signals)\./.test(k)));
    for (const section of ["parts", "signals"] as const) for (const [name, { drives }] of Object.entries<{ drives: Drive[] }>(room[section])) {
      if (drives.some((d) => (d.do === "motion" || d.do === "pose") && mine.has(`motions.${d.motion}`))) keys.add(`${section}.${name}`);
    }
    for (const [name, m] of Object.entries(room.motions)) if (mine.has(`motions.${name}`) && "phase" in m && m.phase !== undefined) { const part = room.phases[m.phase]?.part; if (part !== undefined) keys.add(`parts.${part}`); }
    return keys;
  }

  /** `a+b` → Spielstand. Der erste Raum, der alle Namen kennt, zählt. */
  function find(asset: string, text: string): { target: WorldRoom; state: { flags: Set<string>; inventory: Map<string, number> } } {
    const wanted = text.split("+").filter((n) => n !== START), candidates = of(asset);
    if (!candidates.length) throw new Error(`Asset „${asset}“ steht in keiner Asset-Liste unter world3d/<raum>/base.json, deshalb hat es keine Zustände`);
    for (const target of candidates) {
      const known = names(target), full = wanted.map((n) => known.find((k) => k === n || short(k) === n));
      if (full.every((n) => n !== undefined)) return { target, state: { flags: new Set(full), inventory: new Map(full.map((n) => [n, 1])) } };
    }
    throw new Error(`Zustand „${text}“ gibt es nicht. Möglich: ${[START, ...candidates.flatMap(names).map(short)].join(", ")}, mehrere mit „+“`);
  }

  return {
    list: (asset, nodes) => [START, ...new Set(of(asset).flatMap((r) => { const c = conditions(r); return [...touching(r, nodes)].flatMap((k) => (c.has(k) ? atoms(c.get(k)!) : [])); }).map(short))],
    evaluate(asset, text, seconds) {
      const [head, at] = text.split(/@(.*)/s), [first, second] = head!.split(">"), { target, state } = find(asset, first!), { room, def } = target, drives = createRoomDrives(room, def);
      drives.sync(state, { snap: true });
      if (second !== undefined) drives.sync(find(asset, second).state);
      if (at === undefined) { drives.update(seconds); return drives; }
      if (second !== undefined) throw new Error("Entweder ein Wechsel „von>nach“ mit --time oder ein fester Anteil „@0.28“, nicht beides");
      const [name, share] = at.includes(":") ? at.split(":") as [string, string] : [undefined, at], part = Number(share), running = Object.keys(room.phases).filter((p) => drives.phase(p).level > 0);
      if (!(part >= 0 && part <= 1) || share === "") throw new Error(`„@${at}“: erwartet einen Anteil der Umdrehung von 0 bis 1, z. B. @0.28 oder @presse:0.28`);
      const phase = name ?? (running.length === 1 ? running[0]! : undefined);
      if (phase === undefined || !running.includes(phase)) throw new Error(running.length ? `Welche Phase? Es laufen: ${running.join(", ")}. Schreibweise @${running[0]}:${share}` : `Im Zustand „${head}“ läuft keine Phase`);
      drives.update((part * 60) / room.phases[phase]!.rpm);
      return drives;
    },
  };
}
