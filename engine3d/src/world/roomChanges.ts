// Alle Raumwechsel, die der Inhalt kennt: Ausgänge und `changeRoom`, auch in Dialogen, Sequenzen, Handlungszählern, Waagen und Sanduhren, die jemand in einem
// Raum beginnt. Verfolgt wird, in welchem Raum die Spielfigur dabei steht: Führt eine Sequenz erst nach B und dann nach C,
// sind das A → B und B → C, nicht A → C. Bedingungen zählen nicht, jeder Zweig gilt als möglich.
import type { ContentIndex } from "@engine/core/content/load.ts";
import { isScaleEffect, scaleLists } from "@engine/core/content/scaleFacts.ts";
import type { Effect } from "@engine/core/schema/index.ts";

/** `where`: Datei und Ort des Wechsels, für die Meldung */
export type RoomChange = { from: string; to: string; where: string };
type Content = Pick<ContentIndex, "rooms" | "dialogs" | "cutscenes" | "items" | "counters" | "scales" | "clocks">;

const isEffects = (v: unknown): v is Effect[] => Array.isArray(v) && v.length > 0 && v.every((e) => typeof (e as { type?: unknown } | null)?.type === "string");

export function roomChanges({ rooms, dialogs, cutscenes, items, counters, scales, clocks }: Content): RoomChange[] {
  const found = new Map<string, RoomChange>(), seen = new Set<string>();
  /** Räume am Ende jeder Datei, je Raum am Anfang */
  const ends = new Map<string, Set<string>>();
  let grown = false;
  const add = (from: string, to: string, where: string) => { const key = `${from} ${to}`; if (from !== to && !found.has(key)) found.set(key, { from, to, where }); };

  /** Räume, in denen die Figur nach diesen Effekten stehen kann */
  const run = (list: readonly Effect[], start: string, where: string): Set<string> => {
    let now = new Set([start]);
    for (const e of list) now = new Set([...now].flatMap((room) => [...step(e, room, where)]));
    return now;
  };
  const step = (e: Effect, room: string, where: string): Iterable<string> => {
    if (e.type === "changeRoom") { add(room, e.room, where); return [e.room]; }
    if (e.type === "if") return [...run(e.then, room, where), ...run(e.else ?? [], room, where)];
    if (e.type === "startCutscene") return once(`cutscenes/${e.cutscene}`, room, (at) => run(cutscenes.get(e.cutscene)?.steps ?? [], room, at));
    // „Angekommen“ läuft nur an der letzten Station, sonst bleibt sie im Raum.
    if (e.type === "advance") return [room, ...once(`counters/${e.counter}`, room, (at) => run(counters.get(e.counter)?.def.arrived ?? [], room, at))];
    // Auch „Gleichstand“ und „zu viel“ laufen nur manchmal.
    if (isScaleEffect(e)) return [room, ...scaleLists(e, scales).flatMap(([name, list]) => [...once(`scales/${e.scale} ${name}`, room, () => run(list, room, `scales/${e.scale}.json ${name}`))])];
    // Der Ablauf einer Sanduhr kommt später. Geprüft wird er in dem Raum, in dem sie beginnt, die Liste geht dort weiter.
    if (e.type === "startClock") { once(`clocks/${e.clock}`, room, (at) => run(clocks.get(e.clock)?.def.elapsed ?? [], room, at)); return [room]; }
    if (e.type === "startDialog") return once(`dialogs/${e.dialog}`, room, (at) => talk(e.dialog, dialogs.get(e.dialog)?.start, room, at));
    return [room];
  };
  /** Jede Datei einmal je Raum und Durchlauf. Ruft sie sich selbst auf, gilt, was der letzte Durchlauf schon weiß. */
  const once = (file: string, room: string, visit: (where: string) => Iterable<string>): Iterable<string> => {
    const key = `${file} ${room}`;
    if (seen.has(key)) return ends.get(key) ?? [room];
    seen.add(key);
    const known = ends.get(key) ?? new Set<string>(), size = known.size;
    for (const r of visit(`${file}.json`)) known.add(r);
    grown ||= known.size > size;
    ends.set(key, known);
    return known;
  };
  /** Ein Raumwechsel schließt den Dialog: Weiter geht es nur dort, wo die Figur noch im selben Raum steht. */
  const talk = (dialog: string, node: string | undefined, room: string, where: string): Iterable<string> => {
    const def = node === undefined ? undefined : dialogs.get(dialog)?.nodes[node];
    if (!def) return [room];
    return once(`dialogs/${dialog} ${node}`, room, () => {
      const last = new Set([room, ...run(def.effects ?? [], room, where)]);
      for (const o of def.options ?? []) {
        const after = run(o.effects ?? [], room, where);
        for (const r of after) last.add(r);
        if (after.has(room)) for (const r of talk(dialog, o.next, room, where)) last.add(r);
      }
      return last;
    });
  };
  /** Sucht Effektlisten überall in einem Raum oder Gegenstand. */
  const scan = (value: unknown, room: string, where: string): void => {
    if (isEffects(value)) { run(value, room, where); return; }
    if (value !== null && typeof value === "object") for (const [key, v] of Object.entries(value)) scan(v, room, `${where}${where.endsWith(" ") ? "" : "."}${key}`);
  };

  // So oft, bis kein Raum mehr dazukommt: Sequenzen und Dialoge dürfen sich im Kreis aufrufen.
  do {
    grown = false;
    seen.clear();
    for (const [id, { def }] of rooms) {
      for (const [h, { exit }] of Object.entries(def.hotspots ?? {})) if (exit) add(id, exit.room, `rooms/${id}/room.json hotspots.${h}`);
      scan(def, id, `rooms/${id}/room.json `);
      for (const [item, { def: own }] of items) scan(own, id, `items/${item}/item.json `);
    }
  } while (grown);
  return [...found.values()];
}
