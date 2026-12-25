// Meldet, wann und wo ein Fuß des Gefährts aufsetzt. Daraus wird der Klang der Tritte (sound/ride.ts).
import { Vector3 } from "three/webgpu";
import type { StageRoom } from "../../world/stageTypes.ts";

const LEGS = ["l1", "l2", "l3", "r1", "r2", "r3"], DOWN = 0.012, LIFTED = 0.05;

/** `touch`: Ein Fuß setzt auf, `front` für die beiden vorderen */
export function createTread(room: Pick<StageRoom, "node">, touch: (at: Vector3, front: boolean) => void) {
  const soles = LEGS.flatMap((l) => { const node = room.node(`anchor:gefaehrt-${l}-sohle`); return node ? [{ node, up: false, front: l.endsWith("1") }] : []; }), at = new Vector3();
  return {
    /** Nach einem Sprung hat niemand aufgesetzt. */
    reset() { for (const s of soles) s.up = false; },
    update() {
      for (const s of soles) {
        const { y } = s.node.getWorldPosition(at);
        if (s.up && y < DOWN) { s.up = false; touch(at, s.front); }
        if (y > LIFTED) s.up = true;
      }
    },
  };
}
