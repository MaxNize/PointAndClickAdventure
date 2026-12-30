// Welche Effektlisten ein Effekt über eine eigene Datei auslöst: „angekommen“ eines Zählers, „Gleichstand“ und „zu viel“ einer Waage,
// der Ablauf einer Sanduhr, die Folgen eines Bretts, einer Schrittrunde, eines Zeitspiels oder eines Epilogs. Hier fragen die Prüfungen der 3D-Fassung, statt jede Art selbst aufzuzählen.
import type { Board, Effect, Round, Timing } from "../schema/index.ts";
import type { ContentIndex } from "./load.ts";
import { isScaleEffect, scaleLists } from "./scaleFacts.ts";

export type LaterContent = Pick<ContentIndex, "counters" | "scales" | "clocks" | "boards" | "rounds" | "timings" | "epilogs">;
export type LaterList = {
  /** Datei ohne Endung, dahinter der Teil, falls sie mehrere Listen hat, z. B. `scales/<id> balanced` */
  name: string;
  list: readonly Effect[];
  /** `now`: an der Stelle des Effekts, aber nicht jedes Mal. `later`: als eigene Aktion, die Liste mit dem Effekt geht vorher weiter. */
  when: "now" | "later";
};

/** Effektlisten eines Bretts mit ihrer Stelle in der Datei */
export const boardLists = (def: Board): (readonly [part: string, list: readonly Effect[]])[] =>
  (def.rule === "plan" ? (["taken", "empty"] as const).flatMap((part) => Object.entries(def[part]).map(([place, list]) => [`${part}.${place}`, list] as const))
    : [["solved", def.solved], ["wrong", def.wrong], ["limit.effects", def.limit?.effects ?? []], ["needs.else", def.needs?.else ?? []]]);

/** Effektlisten einer Schrittrunde. „Entdeckt“ läuft als eigene Aktion, sobald ein Wächter die Spielfigur sieht. */
export const roundLists = (def: Round): (readonly [part: string, list: readonly Effect[], when: LaterList["when"]])[] => [
  ...Object.entries(def.tasks).map(([task, { done = [] }]) => [`tasks.${task}.done`, done, "now"] as const),
  ...(def.rule === "post" ? [["spotted", def.spotted, "later"] as const]
    : [["bell.effects", def.bell.effects ?? [], "now"] as const, ["onTime", def.onTime, "now"] as const, ["late", def.late, "now"] as const]),
];

/** Effektlisten eines Zeitspiels. `solved` ganz oben läuft erst, wenn es zu ist. */
export const timingLists = (def: Timing): (readonly [part: string, list: readonly Effect[]])[] => [
  ...(def.kind === "heat" ? def.tray.map(({ early = [] }, i) => [`tray.${i}.early`, early] as const) : []),
  ...def.rounds.flatMap((r, i) => (["before", "solved", "boiled"] as const).map((part) => [`rounds.${i}.${part}`, r[part] ?? []] as const)),
  ["boiled", def.boiled], ["solved", def.solved],
];
/** Dazu die ruhige Fassung (beim Brauen ist es dasselbe Spiel), danach läuft `solved`. Sie beginnt am Knoten einer Runde. Den erreicht auch der Startknoten (`dialog.unreachable`), also zählt das ganze Gespräch. */
const timingFollows = (def: Timing): ReturnType<typeof timingLists> => [...timingLists(def), ...(def.kind === "heat" ? [] : [["calm", [{ type: "startDialog", dialog: def.calm }, ...def.solved]] as const])];

/** Listen von Brett, Schrittrunde und Zeitspiel, je mit Datei und Teil */
function opened(e: Effect, { boards, rounds, timings }: LaterContent): LaterList[] {
  const now = (file: string, lists: ReturnType<typeof boardLists>) => lists.map(([part, list]): LaterList => ({ name: `${file} ${part}`, list, when: "now" }));
  if (e.type === "openBoard") return boards.has(e.board) ? now(`boards/${e.board}`, boardLists(boards.get(e.board)!.def)) : [];
  if (e.type === "startTiming") return timings.has(e.timing) ? now(`timings/${e.timing}`, timingFollows(timings.get(e.timing)!.def)) : [];
  if (e.type === "stepRound") return rounds.has(e.round) ? roundLists(rounds.get(e.round)!.def).map(([part, list, when]) => ({ name: `rounds/${e.round} ${part}`, list, when })) : [];
  return [];
}

const one = (name: string, list: readonly Effect[] | undefined, when: LaterList["when"]): LaterList[] => (list ? [{ name, list, when }] : []);

/** Arten mit genau einer Liste */
function single(e: Effect, { counters, clocks, epilogs }: LaterContent): LaterList[] | undefined {
  if (e.type === "advance") return one(`counters/${e.counter}`, counters.get(e.counter)?.def.arrived, "now");
  if (e.type === "startClock") return one(`clocks/${e.clock}`, clocks.get(e.clock)?.def.elapsed, "later");
  return e.type === "startEpilog" ? one(`epilogs/${e.epilog}`, epilogs.get(e.epilog)?.def.after, "now") : undefined;
}

/** Leer, wenn der Effekt keine Liste auslöst oder seine Datei fehlt. */
export function laterLists(e: Effect, content: LaterContent): LaterList[] {
  const own = single(e, content);
  if (own) return own;
  return isScaleEffect(e) ? scaleLists(e, content.scales).map(([part, list]) => ({ name: `scales/${e.scale} ${part}`, list, when: "now" })) : opened(e, content);
}
