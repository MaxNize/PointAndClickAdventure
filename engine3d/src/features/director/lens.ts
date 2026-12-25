// Der Putto auf dem Brunnen prüft seine Besucher: Steht Lio vor dem Brunnen, hebt er die Lupe (`pivot:lupe`) und fährt mit ihr
// langsam auf und ab. Gedreht wird um die Faust, deshalb bleiben die Winkel klein.
import { MathUtils, Quaternion, Vector3, type Object3D } from "three";
import type { WorldContext } from "../../world/context.ts";

/** Platz vor dem Brunnen (`walkTo` von `hotspot-brunnen`) und wie nah man ihm sein muss (Einheiten) */
export const VISITOR = { x: 850, y: 1200, near: 60 } as const;
/** Grad: heben, suchen. Zeitkonstante (s) */
const LIFT = 16, SEARCH = 9, EASE_SEC = 0.35;
const SIDE = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0);

export function createLens({ host, stage }: Pick<WorldContext, "host" | "stage">) {
  const { state } = host.runtime, turn = new Quaternion();
  /** Ruhelage je Linse. Kommt der Raum wieder, ist es eine neue, die alte hält hier niemand fest. */
  const rests = new WeakMap<Object3D, Quaternion>();
  let level = 0, time = 0;
  return {
    get level() { return level; },
    update(dt: number) {
      const room = stage.active, node = room.id === "foyer" ? room.node("pivot:lupe") : undefined;
      if (!node) return;
      const rest = rests.get(node) ?? node.quaternion.clone();
      rests.set(node, rest);
      const wanted = Math.hypot(state.player.x - VISITOR.x, state.player.y - VISITOR.y) < VISITOR.near ? 1 : 0;
      level = Math.abs(wanted - level) < 1e-3 ? wanted : MathUtils.lerp(level, wanted, 1 - Math.exp(-dt / EASE_SEC));
      if (level === 0) { time = 0; node.quaternion.copy(rest); return; }
      time += dt;
      node.quaternion.copy(rest).multiply(turn.setFromAxisAngle(SIDE, -LIFT * level * MathUtils.DEG2RAD)).multiply(turn.setFromAxisAngle(UP, SEARCH * level * Math.sin(time * 2.1) * MathUtils.DEG2RAD));
    },
  };
}
