// Alle Figuren eines Schritts gehen zugleich los (FA-E-71), die Liste wartet auf die letzte. Kein Effekt aus dem Vertrag, `stepRound` stellt
// diese Aufgabe vor die Flags: So gilt der neue Platz einer Figur genau dort, wo sie steht (wie beim Handlungszähler).
import { planWalk } from "../../runtime/movement.ts";
import { isAt, placementOf, restOf } from "../../scene/placement.ts";
import type { Room } from "../../schema/index.ts";
import type { EffectContext, EffectTask } from "../types.ts";
import { finishWalk, reportStep, resolveFigure, type Figure } from "../figures/figure.ts";

/** Schickt eine Figur zu dem Platz, der mit `after` gilt. `undefined`: Sie steht nicht im Raum, sitzt, ist schon da oder findet keinen Weg. */
function sendOff({ content, state, events }: EffectContext, room: Room, who: string, after: ReadonlySet<string>): Figure | undefined {
  const next = placementOf(room, who, { inventory: state.inventory, flags: after as Set<string> });
  if (!next || !placementOf(room, who, state) || restOf(room, who, state) !== undefined) return undefined;
  const figure = resolveFigure(content, state, who);
  if ("error" in figure || isAt(figure.pose, next)) return undefined;
  const way = planWalk(room.walkable, figure.pose, [next.x, next.y]);
  if (way.ok) return figure;
  events.emit("error", way.error); // Der Schritt zählt trotzdem, die Figur steht dann ohne Weg am neuen Platz.
  return undefined;
}

/** `after`: Flags nach dem Schritt. In einem anderen Raum als `room` geht niemand sichtbar. */
export const walkAll = (room: string, figures: readonly string[], after: ReadonlySet<string>): EffectTask => (ctx) => {
  const { content, state, events } = ctx, def = state.room === room ? content.rooms.get(room)?.def : undefined;
  if (!def) return undefined;
  const walking = figures.flatMap((who) => sendOff(ctx, def, who, after) ?? []);
  return {
    wait: {
      advance: () => (walking.some(({ pose }) => pose.path.length > 0) ? undefined : 0),
      finish() {
        for (const figure of walking) {
          if (figure.pose.path.length === 0) continue;
          finishWalk(figure.pose);
          reportStep(content, state, events, figure);
        }
      },
    },
  };
};
