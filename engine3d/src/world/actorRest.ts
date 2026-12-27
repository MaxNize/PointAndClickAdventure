// Ruheplatz einer Figur in ihrem Raum (FA-E-51): Der Kern sagt, ob sie gerade sitzt, der Raum nennt die Maße. Hinsetzen und
// Aufstehen gehen sofort. Im Sitzen bleibt der Unterkörper stehen, wie der Platz es sagt, und nur der Oberkörper wendet sich.
import { CylinderGeometry, MathUtils, Vector3, type Mesh } from "three/webgpu";
import { placementOf, restOf } from "@engine/core/scene/placement.ts";
import type { GameState } from "@engine/core/runtime/state.ts";
import type { Known } from "./acquaintance.ts";
import type { ActorPose } from "./actorTypes.ts";
import type { FigureModel } from "./figures.ts";
import { clampTurn } from "./follow.ts";
import { TARGET_PADDING, targetBody } from "./greyAsset.ts";
import type { RestDef } from "./restSchema.ts";
import type { RoomPlan } from "./stage.ts";

/** So weit wendet sie sich im Sitzen, wenn `face` eine andere Richtung nennt als ihr Platz */
const MAX_FACE = MathUtils.degToRad(45);

/** Wie sie nach einer Meldung des Kerns oder einer Szene dasteht: Richtung des Körpers, Blickziel und ob sie sofort dort ist */
export type Stance = { yaw: number; snap: boolean; look: Vector3 | undefined };
type Before = { /** Eine Szene führt sie, dann steht sie */ led: boolean; snap: boolean; /** Wo ihr Körper gerade ist */ from: Vector3; look: Vector3 | undefined };
export type ActorRest = {
  /** Klickkörper der Figur, im Sitzen niedriger */ readonly target: Mesh;
  /** Sagt der Kern inzwischen etwas anderes als das, was sie zeigt? */ stale(): boolean;
  /** Setzt sie hin oder stellt sie auf, wie der Kern es sagt */ stance(pose: ActorPose, before: Before): Stance;
};
const upright: ActorRest["stance"] = ({ yaw }, { snap, look }) => ({ yaw, snap, look: snap ? undefined : look });
/** Ohne `rest` kann sie nicht sitzen, etwa die Spielfigur */
export const stanceOf = (rest: ActorRest | undefined): ActorRest["stance"] => rest?.stance ?? upright;

export function createActorRest(room: RoomPlan, id: string, state: GameState, model: FigureModel, known: Known | undefined): ActorRest {
  let name: string | undefined, now: RestDef | undefined, yaw = 0, last = 0;
  const { height } = model, tall = height + 0.05, radius = model.width / 2 + TARGET_PADDING, target = targetBody(new CylinderGeometry(radius, radius, tall, 12), id);
  const fit = () => { const { drop = 0 } = model; target.scale.y = (tall - drop) / tall; target.position.y = (height - drop) / 2; known?.tall(height - drop); };
  model.root.add(target);
  fit();
  /** `true`: Sie hat sich gerade gesetzt, umgesetzt oder ist aufgestanden */
  const take = (led: boolean): boolean => {
    const next = led ? undefined : restOf(room.def, id, state);
    if (next === name) return false;
    name = next;
    now = name === undefined ? undefined : room.world.rests[name];
    if (now) yaw = last = room.frame.yawOf(placementOf(room.def, id, state)!.facing);
    model.rest?.(now);
    fit();
    return true;
  };
  /** Punkt, zu dem sie nach einem `face` schaut. Nennt es wieder die Richtung ihres Platzes, schaut sie geradeaus */
  const facedAt = (pose: ActorPose, turn: number): Vector3 | undefined => {
    if (pose.yaw === yaw) return undefined;
    const body = yaw + MathUtils.degToRad(turn), to = body + clampTurn(body, pose.yaw, MAX_FACE);
    return new Vector3(Math.sin(to) * 3, height * 0.86 - (model.drop ?? 0), Math.cos(to) * 3).add(pose.position);
  };
  return {
    target,
    stale: () => restOf(room.def, id, state) !== name,
    stance(pose, before) {
      const changed = take(before.led);
      if (!now) return upright(pose, { ...before, snap: before.snap || changed });
      // Wer sitzt, rutscht nicht
      const snap = before.snap || changed || pose.position.distanceTo(before.from) > 1e-3, faces = pose.yaw !== last;
      last = pose.yaw;
      return { yaw, snap, look: faces ? facedAt(pose, now.turn ?? 0) : snap ? undefined : before.look };
    },
  };
}
