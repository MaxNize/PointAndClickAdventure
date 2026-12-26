// Warten vor der Tür: Der Raum dahinter steht noch nicht. Die Figur geht schon hin, im alten Raum läuft alles weiter, und die Kamera
// folgt wie sonst. Die Fahrt selbst (transit.ts) braucht Figuren und Griffe des neuen Raums und wird erst danach geplant.
import { Vector3 } from "three";
import { findPath } from "@engine/core/pathfinding/findPath.ts";
import { castOf } from "@engine/core/scene/placement.ts";
import type { Actors, ActorView } from "./actors.ts";
import { pathAround } from "./aroundFigures.ts";
import { yawTo } from "./follow.ts";
import type { StageRoom } from "./stage.ts";
import { WALK_SPEED } from "./rideWalk.ts";
import { floorPath } from "./transitPath.ts";

/** Wer in diesem Raum gerade zu sehen ist */
const standing = (actors: Pick<Actors, "view">, { id, def }: StageRoom): Vector3[] =>
  castOf(def).flatMap((character) => { const root = actors.view(`figur-${character}`, id)?.root; return root?.visible ? [root.position] : []; });

/** Weg der Figur bis vor die Tür, um die anderen im Raum herum. Aus einem Gespräch heraus („Bringen Sie mich zur Bühne!“) kann sie überall im Raum stehen. */
export function approach(room: StageRoom, asset: string, position: Vector3, actors: Pick<Actors, "view">): Vector3[] {
  const { def, world, frame } = room;
  const hotspot = Object.keys(world.doors).find((h) => world.doors[h]!.asset === asset)!, { x, y } = def.hotspots![hotspot]!.walkTo, here = frame.toPlan(position);
  const around = pathAround(def.walkable, here, [x, y], standing(actors, room).map(frame.toPlan)), found = around ? { ok: true as const, path: around } : findPath(def.walkable, here, [x, y]);
  // Steht sie knapp außerhalb der begehbaren Fläche, geht sie gerade zur Tür.
  return [position.clone(), ...floorPath(frame, found.ok ? found.path : [here, [x, y]]).slice(1)];
}

/** Führt die Figur je Bild ein Stück weiter. Am Ende steht sie und wartet. */
export function walkTo(player: ActorView, path: readonly Vector3[]): (dtSec: number) => void {
  const left = path.slice(1), at = path[0]!.clone(), step = new Vector3();
  let yaw = player.root.rotation.y;
  return (dtSec) => {
    let reach = WALK_SPEED * dtSec;
    while (left[0] && reach > 0) {
      const far = step.copy(left[0]).sub(at).length();
      if (far > 1e-4) yaw = yawTo(step.x, step.z);
      if (far > reach) at.addScaledVector(step, reach / far); else at.copy(left.shift()!);
      reach -= far;
    }
    const moving = left.length > 0;
    player.place({ position: at, yaw, moving });
    player.setActivity(moving ? "walk" : "idle");
  };
}
