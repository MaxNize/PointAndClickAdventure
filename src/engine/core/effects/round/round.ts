// Effekte `startTask`, `stepRound` und `resetRound` (FA-E-71, FA-E-72, Asset-Vertrag: Schrittrunde). Der Autor stellt `stepRound` ans Ende
// einer zählenden Handlung: Erst wirkt sie, dann gehen die Figuren, dann fallen die Flags, zuletzt laufen die Folgen.
import type { RuntimeError } from "../../runtime/events.ts";
import { openPost, stepPost } from "../../rounds/post.ts";
import type { PostDistance } from "../../rounds/types.ts";
import { openWalk, stepWalk } from "../../rounds/walk.ts";
import { wayLength } from "../../rounds/wayLength.ts";
import { placementOf } from "../../scene/placement.ts";
import type { Effect } from "../../schema/index.ts";
import type { PostRound, WalkRound } from "../../schema/round.ts";
import { figuresOf, postFlags, postStandOf, roundChanges, roundPrefix, walkFlags, walkStandOf } from "../../state/rounds.ts";
import type { EffectContext, EffectHandler, EffectTask } from "../types.ts";
import { walkAll } from "./walkAll.ts";

const missing = (round: string): { error: RuntimeError } => ({ error: { code: "effect.round-missing", message: `Schrittrunde „${round}“ gibt es nicht` } });

/** Stellt den Stand der Runde her: neue Flags setzen, danach alte löschen */
const settle = (round: string, want: readonly string[]): EffectTask => ({ state, world }) => {
  const { on, off } = roundChanges(round, state.flags, want);
  for (const flag of on) world.setFlag(flag);
  for (const flag of off) world.setFlag(flag, false);
};

export const startTask: EffectHandler<"startTask"> = (ctx, { round, task }) => {
  const def = ctx.content.rounds.get(round)?.def, { flags } = ctx.state;
  if (!def) return missing(round);
  if (!Object.hasOwn(def.tasks, task)) return { error: { code: "round.task-unknown", message: `Aufgabe „${task}“ gibt es in der Schrittrunde „${round}“ nicht` } };
  return { next: [settle(round, def.rule === "walk" ? walkFlags(def, openWalk(def, walkStandOf(def, flags), task)) : postFlags(def, openPost(def, postStandOf(def, flags), task)))] };
};

/** Weg vom Posten zur Aufgabe. Wer an seinem Posten nicht zu sehen ist, geht nirgendwohin. */
function distanceIn({ content, state }: EffectContext, def: PostRound): PostDistance {
  const room = content.rooms.get(def.room)?.def, flags = new Set([...state.flags].filter((f) => !f.startsWith(roundPrefix(def.id))));
  return (figure, task) => {
    const home = room && placementOf(room, figure, { inventory: state.inventory, flags }), { x, y } = def.tasks[task]!;
    return home ? wayLength(room.walkable, [home.x, home.y], [x, y]) : Infinity;
  };
}

/** Was ein Schritt ergibt: die Flags danach und die Folgen in ihrer Reihenfolge */
type Turn = { want: string[]; lists: readonly Effect[] };
function walkTurn(def: WalkRound, { state }: EffectContext): Turn {
  const { stand, done, bell, arrived } = stepWalk(def, walkStandOf(def, state.flags));
  return { want: walkFlags(def, stand), lists: [...done.flatMap(({ task }) => def.tasks[task]!.done ?? []), ...(bell ? def.bell.effects ?? [] : []), ...(arrived ? def[arrived] : [])] };
}
function postTurn(def: PostRound, ctx: EffectContext): Turn {
  const { stand, done } = stepPost(def, postStandOf(def, ctx.state.flags), distanceIn(ctx, def));
  return { want: postFlags(def, stand), lists: done.flatMap(({ task }) => def.tasks[task]!.done ?? []) };
}

export const stepRound: EffectHandler<"stepRound"> = (ctx, { round }) => {
  const def = ctx.content.rounds.get(round)?.def, { flags } = ctx.state;
  if (!def) return missing(round);
  const { want, lists } = def.rule === "walk" ? walkTurn(def, ctx) : postTurn(def, ctx), { on, off } = roundChanges(round, flags, want);
  const after = new Set([...flags, ...on].filter((flag) => !off.includes(flag)));
  return { next: [walkAll(def.room, figuresOf(def), after), settle(round, want), ...lists] };
};

/** Alles zurück an den Anfang: Jede Figur steht sofort am Ausgangsplatz. Ein Entdecken, das noch aussteht, entfällt. */
export const resetRound: EffectHandler<"resetRound"> = ({ content, state }, { round }) => {
  if (!content.rounds.has(round)) return missing(round);
  if (state.spotted === round) state.spotted = undefined;
  return { next: [settle(round, [])] };
};
