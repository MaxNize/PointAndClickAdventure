// Befehle, die die Spielfigur laufen lassen: Sie geht um die Figuren herum, die gerade im Raum stehen. Der Kern geht den Weg aus
// aroundFigures.ts, weil er nur für diesen einen Befehl dessen schmalen Streifen als begehbare Fläche bekommt und danach wieder die eigene.
// Wege aus Effekten und Zwischensequenzen kommen hier nicht vorbei und bleiben, wie der Inhalt sie vorgibt.
import type { ContentIndex } from "@engine/core/content/load.ts";
import { findTarget, looksFromAfar } from "@engine/core/interaction/targets.ts";
import { command, type Command, type CommandResult } from "@engine/core/runtime/commands.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { placementsOf } from "@engine/core/scene/placement.ts";
import type { Point, Room } from "@engine/core/schema/index.ts";
import { pathAround, standAround, stripAlong } from "../world/aroundFigures.ts";

/** Wo die Figuren stehen oder gleich stehen werden, im Grundriss */
function standing({ state }: Runtime, room: Room): Point[] {
  return placementsOf(room, state).map((c) => {
    const now = state.figures.get(`figur-${c.character}`);
    return now?.path.at(-1) ?? [(now ?? c).x, (now ?? c).y];
  });
}

function withFloor(content: ContentIndex, id: string, walkable: Room["walkable"]): ContentIndex {
  const room = content.rooms.get(id)!;
  return { ...content, rooms: new Map(content.rooms).set(id, { ...room, def: { ...room.def, walkable } }) };
}

/** Platz, zu dem ein Befehl die Spielfigur schickt, wenn sie dafür laufen muss. Beim Ansehen aus der Ferne bleibt sie stehen (FA-E-89). */
function goalOf({ content, state }: Runtime, cmd: Command): Point | undefined {
  if (cmd.type === "walkTo") return cmd.point;
  const to = "target" in cmd ? findTarget(content, state, cmd.target) : undefined;
  if (!to || (cmd.type === "interact" && looksFromAfar(to, cmd.verb))) return undefined;
  return [to.walkTo.x, to.walkTo.y];
}

export function dispatchAround(core: Runtime, input: unknown): CommandResult {
  const { success, data } = command.safeParse(input);
  return success && !core.busy && !core.state.ended ? walkAround(core, data) : core.dispatch(input);
}

function walkAround(core: Runtime, cmd: Command): CommandResult {
  const { content, state } = core, room = content.rooms.get(state.room)?.def, wanted = goalOf(core, cmd);
  if (!room || !wanted) return core.dispatch(cmd);
  const { walkable } = room, figures = standing(core, room), start: Point = [state.player.x, state.player.y];
  const free = cmd.type === "walkTo", goal = free ? standAround(walkable, start, wanted, figures) : wanted, sent = free ? { ...cmd, point: goal } : cmd;
  const path = pathAround(walkable, start, goal, figures);
  if (!path) return core.dispatch(sent);
  core.replaceContent(withFloor(content, state.room, stripAlong(path)));
  try { return core.dispatch(sent); } finally { core.replaceContent(content); }
}
