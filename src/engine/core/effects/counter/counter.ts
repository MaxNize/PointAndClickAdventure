// Effekte `advance` und `resetCounter` (FA-E-69, Asset-Vertrag: Handlungszähler). Der Autor stellt `advance` ans Ende der
// Effektliste einer zählenden Handlung: Erst wirkt sie, dann geht die Figur, dann fällt das Flag der neuen Station.
import type { RuntimeError } from "../../runtime/events.ts";
import { isAt, placementOf, restOf } from "../../scene/placement.ts";
import type { Effect } from "../../schema/index.ts";
import { counterFlag, stationOf } from "../../state/counters.ts";
import type { EffectContext, EffectHandler } from "../types.ts";

const missing = (counter: string): { error: RuntimeError } => ({
  error: { code: "effect.counter-missing", message: `Handlungszähler „${counter}“ gibt es nicht` },
});

/**
 * Weg der Figur zu dem Platz, der mit `flag` gilt. Sie geht vor dem Flag, damit ihr neuer Platz genau dort gilt, wo sie steht.
 * Leer, wenn sie nicht im Raum steht, sitzt oder ihren Platz behält: Dann fällt nur das Flag.
 */
function walkToNext({ content, state }: EffectContext, figure: string | undefined, flag: string): Effect[] {
  const room = content.rooms.get(state.room)?.def;
  if (!room || figure === undefined) return [];
  const here = placementOf(room, figure, state);
  const next = placementOf(room, figure, { inventory: state.inventory, flags: new Set([...state.flags, flag]) });
  if (!here || !next || here === next || restOf(room, figure, state) !== undefined) return [];
  if (isAt(state.figures.get(`figur-${figure}`) ?? here, next)) return [];
  return [{ type: "walkTo", character: figure, x: next.x, y: next.y }];
}

/** Eine Station weiter. An der letzten geschieht nichts mehr, `arrived` läuft also genau einmal. */
export const advanceCounter: EffectHandler<"advance"> = (ctx, { counter }) => {
  const def = ctx.content.counters.get(counter)?.def;
  if (!def) return missing(counter);
  const station = stationOf(def, ctx.state) + 1;
  if (station > def.stations) return undefined;
  const flag = counterFlag(counter, station);
  return { next: [...walkToNext(ctx, def.figure, flag), { type: "setFlag", flag }, ...(station === def.stations ? def.arrived : [])] };
};

/**
 * Löscht den Stand, die Figur steht wieder an ihrem ersten Platz. Die höchste Station fällt zuletzt: Bis dahin gilt ihr
 * Platz, die Figur springt also einmal und nicht über jede Station zurück.
 */
export const resetCounter: EffectHandler<"resetCounter"> = ({ content, state, world }, { counter }) => {
  if (!content.counters.has(counter)) return missing(counter);
  const prefix = counterFlag(counter, 0).slice(0, -1), stationIn = (flag: string) => Number(flag.slice(prefix.length));
  const set = [...state.flags].filter((flag) => flag.startsWith(prefix)).sort((a, b) => stationIn(a) - stationIn(b));
  for (const flag of set) world.setFlag(flag, false);
  return undefined;
};
