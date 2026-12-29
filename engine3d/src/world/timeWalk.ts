// Nur für Tests: verfolgt die Zeitflags eines Kapitels durch alle Aktionen in Räumen, Gegenständen, Dialogen und Sequenzen, die jemand
// dort beginnt (wie roomChanges.ts). Zwischen dem Löschen der alten und dem Setzen der neuen Zeit gälte eine falsche Farbwelt
// (docs/vertrag/farbwelten.md, „Wechsel“). Bedingungen zählen nicht, jeder Zweig gilt als möglich.
import type { ContentIndex } from "@engine/core/content/load.ts";
import { isScaleEffect, scaleLists } from "@engine/core/content/scaleFacts.ts";
import type { Counter, Effect } from "@engine/core/schema/index.ts";

export type TimeContent = Pick<ContentIndex, "rooms" | "dialogs" | "cutscenes" | "items" | "counters" | "scales" | "clocks">;
export type TimeWalk = {
  /** Sequenz → Räume, in denen sie beginnt oder endet. Wer fehlt, wird von keiner Aktion erreicht. */
  starts: ReadonlyMap<string, ReadonlySet<string>>;
  /** Stellen, an denen ein Bild vergeht, während die alte Zeit weg und die neue noch nicht da ist */
  torn: readonly string[];
};

/** `on`: Zeitflags, die auf diesem Weg gesetzt wurden. `open`: Eins ist gelöscht, und keins steht. */
type Now = { room: string; on: readonly string[]; open: boolean };
type Ways = readonly Now[];

/** Diese Effekte halten die Schlange an (HANDLERS im Kern). Ein Dialog hält mit seinem ersten Satz an. */
const SLOW: ReadonlySet<Effect["type"]> = new Set(["say", "wait", "walkTo", "playAnimation"]);
const isEffects = (v: unknown): v is Effect[] => Array.isArray(v) && v.length > 0 && v.every((e) => typeof (e as { type?: unknown } | null)?.type === "string");
const keyOf = ({ room, on, open }: Now) => `${room} ${on.join()} ${open}`;
const distinct = (ways: Ways): Now[] => [...new Map(ways.map((w) => [keyOf(w), w])).values()];

/** `named`: Zeitflags, nach denen die Regeln der Farbwelten fragen */
export function timeWalk({ rooms, dialogs, cutscenes, items, counters, scales, clocks }: TimeContent, named: ReadonlySet<string>): TimeWalk {
  const starts = new Map<string, Set<string>>(), torn = new Set<string>(), seen = new Set<string>(), ends = new Map<string, Ways>();
  let grown = false;

  const begins = (cutscene: string, { room }: Now) => { starts.set(cutscene, (starts.get(cutscene) ?? new Set()).add(room)); };
  const pause = ({ open }: Now, where: string, what: string) => { if (open) torn.add(`${where}: ${what}`); };
  const flagged = (now: Now, flag: string, set: boolean): Now => {
    if (!named.has(flag)) return now;
    const rest = now.on.filter((f) => f !== flag), on = set ? [...rest, flag].sort() : rest;
    return { ...now, on, open: on.length === 0 };
  };

  const run = (list: readonly Effect[], ways: Ways, where: string): Ways => list.reduce((at, e) => distinct(at.flatMap((now) => step(e, now, where))), ways);
  const enter = (e: Effect, now: Now, where: string): Ways => {
    if (e.type === "changeRoom") return once(`rooms/${e.room} onEnter`, { ...now, room: e.room }, (to, at) => run(rooms.get(e.room)?.def.onEnter ?? [], [to], at));
    if (e.type === "startDialog") return talk(e.dialog, dialogs.get(e.dialog)?.start, now);
    if (e.type === "advance") return count(counters.get(e.counter)?.def, now, where);
    if (isScaleEffect(e)) return [now, ...scaleLists(e, scales).flatMap(([name, list]) => once(`scales/${e.scale} ${name}`, now, (from, at) => run(list, [from], at)))];
    if (e.type !== "startCutscene") { if (SLOW.has(e.type)) pause(now, where, e.type); return [now]; }
    const after = once(`cutscenes/${e.cutscene}`, now, (from, at) => run(cutscenes.get(e.cutscene)?.steps ?? [], [from], at));
    for (const w of [now, ...after]) begins(e.cutscene, w);
    return after;
  };
  /** Ein Handlungszähler wartet nur auf seine Figur. „Angekommen“ läuft nur an der letzten Station. */
  const count = (def: Counter | undefined, now: Now, where: string): Ways => {
    if (def?.figure !== undefined) pause(now, where, "advance");
    return def ? [now, ...once(`counters/${def.id}`, now, (from, at) => run(def.arrived, [from], at))] : [now];
  };
  /** Eine Sanduhr läuft später ab, als eigene Aktion. Geprüft wird in dem Raum, in dem sie beginnt. */
  const elapse = (clock: string, { room }: Now) => {
    once(`clocks/${clock}`, { room, on: [], open: false }, (from, at) => {
      const after = run(clocks.get(clock)?.def.elapsed ?? [], [from], at);
      for (const w of after) pause(w, at, "Ende der Aktion");
      return after;
    });
  };
  const step = (e: Effect, now: Now, where: string): Ways => {
    if (e.type === "endGame") return [];
    if (e.type === "setFlag" || e.type === "clearFlag") return [flagged(now, e.flag, e.type === "setFlag")];
    if (e.type === "if") return [...run(e.then, [now], where), ...run(e.else ?? [], [now], where)];
    if (e.type === "startClock") { elapse(e.clock, now); return [now]; }
    return enter(e, now, where);
  };
  /** Jede Datei einmal je Stand und Durchlauf. Ruft sie sich selbst auf, gilt, was der letzte Durchlauf schon weiß. */
  const once = (file: string, now: Now, visit: (now: Now, where: string) => Ways): Ways => {
    const key = `${file} ${keyOf(now)}`, known = ends.get(key) ?? [];
    if (seen.has(key)) return known;
    seen.add(key);
    const all = distinct([...known, ...visit(now, file)]);
    grown ||= all.length > known.length;
    ends.set(key, all);
    return all;
  };
  const talk = (dialog: string, node: string | undefined, now: Now): Ways => {
    const def = node === undefined ? undefined : dialogs.get(dialog)?.nodes[node];
    if (!def) return [now];
    return once(`dialogs/${dialog} ${node}`, now, (from, where) => {
      pause(from, where, "Satz");
      const said = run(def.effects ?? [], [from], where);
      if (!def.options?.length) return said;
      for (const w of said) pause(w, where, "Auswahl");
      return def.options.flatMap((o) => run(o.effects ?? [], said, `${where} ${o.id}`).flatMap((w) => (w.room === now.room ? talk(dialog, o.next, w) : [w])));
    });
  };
  /** Sucht Effektlisten überall in einem Raum oder Gegenstand. Danach geht das Spiel weiter, also vergeht ein Bild. */
  const scan = (value: unknown, room: string, where: string): void => {
    if (isEffects(value)) for (const w of run(value, [{ room, on: [], open: false }], where)) pause(w, where, "Ende der Aktion");
    else if (value !== null && typeof value === "object") for (const [key, v] of Object.entries(value)) scan(v, room, `${where}${where.endsWith(" ") ? "" : "."}${key}`);
  };

  do {
    grown = false;
    seen.clear();
    for (const [id, { def }] of rooms) {
      scan(def, id, `rooms/${id} `);
      for (const [item, { def: own }] of items) scan(own, id, `items/${item} `);
    }
  } while (grown);
  return { starts, torn: [...torn] };
}
