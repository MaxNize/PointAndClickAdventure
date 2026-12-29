// Welche Effektlisten ein Effekt über eine eigene Datei auslöst: „angekommen“ eines Zählers, „Gleichstand“ und „zu viel“ einer Waage,
// der Ablauf einer Sanduhr, die Folgen eines Bretts. Hier fragen die Prüfungen der 3D-Fassung, statt jede Art selbst aufzuzählen.
import type { Board, Effect } from "../schema/index.ts";
import type { ContentIndex } from "./load.ts";
import { isScaleEffect, scaleLists } from "./scaleFacts.ts";

export type LaterContent = Pick<ContentIndex, "counters" | "scales" | "clocks" | "boards">;
export type LaterList = {
  /** Datei ohne Endung, dahinter der Teil, falls sie mehrere Listen hat, z. B. `scales/<id> balanced` */
  name: string;
  list: readonly Effect[];
  /** `now`: an der Stelle des Effekts, aber nicht jedes Mal. `later`: als eigene Aktion, die Liste mit dem Effekt geht vorher weiter. */
  when: "now" | "later";
};

/** Effektlisten eines Bretts mit ihrer Stelle in der Datei */
export const boardLists = ({ solved, wrong, limit, needs }: Board): (readonly [part: string, list: readonly Effect[]])[] =>
  [["solved", solved], ["wrong", wrong], ["limit.effects", limit?.effects ?? []], ["needs.else", needs?.else ?? []]];

/** Leer, wenn der Effekt keine Liste auslöst oder seine Datei fehlt. */
export function laterLists(e: Effect, { counters, scales, clocks, boards }: LaterContent): LaterList[] {
  const one = (name: string, list: readonly Effect[] | undefined, when: LaterList["when"]): LaterList[] => (list ? [{ name, list, when }] : []);
  if (e.type === "advance") return one(`counters/${e.counter}`, counters.get(e.counter)?.def.arrived, "now");
  if (e.type === "startClock") return one(`clocks/${e.clock}`, clocks.get(e.clock)?.def.elapsed, "later");
  if (e.type === "openBoard") return boards.has(e.board) ? boardLists(boards.get(e.board)!.def).map(([part, list]) => ({ name: `boards/${e.board} ${part}`, list, when: "now" })) : [];
  return isScaleEffect(e) ? scaleLists(e, scales).map(([part, list]) => ({ name: `scales/${e.scale} ${part}`, list, when: "now" })) : [];
}
