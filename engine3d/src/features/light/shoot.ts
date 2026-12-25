// Nimmt einen Raum für seine Spiegelung auf, eine Seite je Schritt. Wann, entscheidet mirrors.ts.
import { Quaternion, Vector3, type CubeRenderTarget, type Scene } from "three/webgpu";
import type { Capture } from "../../render/capture.ts";
import { withoutShadowCache } from "../../render/shadowCache.ts";
import type { Portions } from "../../world/context.ts";
import type { Seat, SeatPart } from "../../world/seats.ts";
import type { Stage, StageRoom } from "../../world/stage.ts";
import { createFlames } from "./flames.ts";
import { showOnly, type AttachedLight } from "./roomLight.ts";
import { carriedOf } from "./shared.ts";
import type { RoomLight } from "./values.ts";

const PART = "aufnahme";
/** Aufnahme eines Platzes. Der nächste Raum dort beginnt mit der alten und Stärke 0, bis seine eigene steht. */
export function mirrorTarget({ parts }: Pick<Seat, "parts">, capture: Pick<Capture, "empty">): CubeRenderTarget {
  const known = parts.get(PART) as (SeatPart & { target: CubeRenderTarget }) | undefined, target = known?.target ?? capture.empty();
  if (!known) parts.set(PART, { target, dispose: () => target.dispose() } as SeatPart);
  return target;
}

type Deps = { scene: Scene; stage: Pick<Stage, "pose">; room: StageRoom; values: RoomLight; capture: Capture; target: CubeRenderTarget; attached: Pick<AttachedLight, "rigs" | "setMirror">; /** Bringt das Licht auf den Stand, auch wenn den Raum niemand sieht */ before(): void };

export function createShoot({ scene, stage, room: { id, group, ...rest }, values, capture, target, attached, before }: Deps): () => Portions {
  const flames = createFlames(rest), { environment } = values;
  let strength = 0;
  return () => {
    const known = strength;
    stage.pose(id);
    before();
    // Ein umlaufender Strahl stünde in der Aufnahme still, eine getragene Lampe bliebe darin am alten Ort.
    const turned = attached.rigs.get(id)!.room.filter((l) => values.lights.some((s) => s.name === l.name && (s.rotate !== undefined || carriedOf(s) !== undefined)));
    const sides = capture.begin(scene, group.localToWorld(new Vector3(...environment.from)), target, group.getWorldQuaternion(new Quaternion()), flames());
    return {
      next() {
        const lit = turned.map((l) => l.intensity);
        // Ohne die alte Spiegelung: Sonst steckte sie in der neuen, und jede weitere Aufnahme fiele heller aus.
        attached.setMirror(values, target.texture, 0);
        for (const l of turned) l.intensity = 0;
        // Die Aufnahme braucht ihren Raum im Bild, und nur ihn, egal wo Lio gerade steht.
        const more = showOnly(scene.children, group, () => withoutShadowCache(() => sides.next()));
        turned.forEach((l, k) => { l.intensity = lit[k]!; });
        strength = more ? known : environment.intensity;
        attached.setMirror(values, target.texture, strength);
        return more;
      },
    };
  };
}
