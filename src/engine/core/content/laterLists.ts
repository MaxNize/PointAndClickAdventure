// Welche Effektlisten ein Effekt über eine eigene Datei auslöst: „angekommen“ eines Zählers, „Gleichstand“ und „zu viel“ einer Waage,
// der Ablauf einer Sanduhr, die Folgen eines Bretts, einer Schrittrunde oder eines Epilogs. Hier fragen die Prüfungen der 3D-Fassung, statt jede Art selbst aufzuzählen.
import type { Board, Effect, Round } from "../schema/index.ts";
import type { ContentIndex } from "./load.ts";
import { isScaleEffect, scaleLists } from "./scaleFacts.ts";

export type LaterContent = Pick<ContentIndex, "counters" | "scales" | "clocks" | "boards" | "rounds" | "epilogs">;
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

/** Effektlisten einer Schrittrunde. „Entdeckt“ läuft als eigene Aktion, sobald ein Wächter die Spielfigur sieht. */
export const roundLists = (def: Round): (readonly [part: string, list: readonly Effect[], when: LaterList["when"]])[] => [
  ...Object.entries(def.tasks).map(([task, { done = [] }]) => [`tasks.${task}.done`, done, "now"] as const),
  ...(def.rule === "post" ? [["spotted", def.spotted, "later"] as const]
    : [["bell.effects", def.bell.effects ?? [], "now"] as const, ["onTime", def.onTime, "now"] as const, ["late", def.late, "now"] as const]),
];

const one = (name: string, list: readonly Effect[] | undefined, when: LaterList["when"]): LaterList[] => (list ? [{ name, list, when }] : []);

/** Arten mit genau einer Liste */
function single(e: Effect, { counters, clocks, epilogs }: LaterContent): LaterList[] | undefined {
  if (e.type === "advance") return one(`counters/${e.counter}`, counters.get(e.counter)?.def.arrived, "now");
  if (e.type === "startClock") return one(`clocks/${e.clock}`, clocks.get(e.clock)?.def.elapsed, "later");
  return e.type === "startEpilog" ? one(`epilogs/${e.epilog}`, epilogs.get(e.epilog)?.def.after, "now") : undefined;
}

/** Leer, wenn der Effekt keine Liste auslöst oder seine Datei fehlt. */
export function laterLists(e: Effect, content: LaterContent): LaterList[] {
  const { scales, boards, rounds } = content, own = single(e, content);
  if (own) return own;
  if (e.type === "openBoard") return boards.has(e.board) ? boardLists(boards.get(e.board)!.def).map(([part, list]) => ({ name: `boards/${e.board} ${part}`, list, when: "now" })) : [];
  if (e.type === "stepRound") return rounds.has(e.round) ? roundLists(rounds.get(e.round)!.def).map(([part, list, when]) => ({ name: `rounds/${e.round} ${part}`, list, when })) : [];
  return isScaleEffect(e) ? scaleLists(e, scales).map(([part, list]) => ({ name: `scales/${e.scale} ${part}`, list, when: "now" })) : [];
}
