// Effekt `walkTo` (FA-E-20, Asset-Vertrag: Aktionen). Die Figur läuft über die Wegsuche zu einem Punkt oder zum
// `walkTo`-Punkt eines Hotspots und hält die Liste bis zur Ankunft an. Bewegt wird in `tick` (eine Uhr für alle
// Figuren), der Blocker prüft nur, ob der Weg leer ist. Beim Vorspulen steht die Figur sofort am Ziel.
import type { RuntimeError } from "../../runtime/events.ts";
import { planWalk } from "../../runtime/movement.ts";
import type { Point, Room } from "../../schema/index.ts";
import type { Blocker, EffectContext, EffectHandler, EffectOf } from "../types.ts";
import { finishWalk, reportPose, resolveFigure, type Figure } from "./figure.ts";

const fail = (code: string, message: string): { error: RuntimeError } => ({ error: { code, message } });

/** Zielpunkt: `x`/`y` oder der `walkTo`-Punkt des Hotspots (Schlüssel wie in room.json, z. B. `hotspot-kiste`). */
function targetOf(room: Room, effect: EffectOf<"walkTo">): Point | { error: RuntimeError } {
  if (effect.hotspot === undefined) return [effect.x ?? 0, effect.y ?? 0];
  const hotspot = room.hotspots?.[effect.hotspot];
  if (!hotspot) return fail("effect.hotspot-unknown", `Hotspot „${effect.hotspot}“ gibt es im Raum „${room.id}“ nicht`);
  return [hotspot.walkTo.x, hotspot.walkTo.y];
}

/** Wartet, bis die Figur am Ziel steht. `finish` setzt sie sofort dorthin und meldet die neue Pose. */
function arrival({ events }: EffectContext, { actor, pose }: Figure): Blocker {
  return {
    advance: () => (pose.path.length > 0 ? undefined : 0),
    finish() {
      if (pose.path.length === 0) return;
      finishWalk(pose);
      reportPose(events, actor, pose);
    },
  };
}

/**
 * Fehler, die Liste läuft weiter: Raum fehlt (`state.ref-missing`), Hotspot unbekannt (`effect.hotspot-unknown`), Figur
 * nicht im Raum (`effect.character-missing`), kein Weg (`path.*` aus der Wegsuche).
 */
export const walkToEffect: EffectHandler<"walkTo"> = (ctx, effect) => {
  const room = ctx.content.rooms.get(ctx.state.room)?.def;
  if (!room) return fail("state.ref-missing", `Raum „${ctx.state.room}“ gibt es nicht`);
  const target = targetOf(room, effect);
  if ("error" in target) return target;
  const figure = resolveFigure(ctx.content, ctx.state, effect.character);
  if ("error" in figure) return figure;
  const walk = planWalk(room.walkable, figure.pose, target);
  if (!walk.ok) return { error: walk.error };
  return { wait: arrival(ctx, figure) };
};
