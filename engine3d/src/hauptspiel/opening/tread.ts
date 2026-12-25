// Gewicht des Gefährts: Setzt ein Fuß nahe der Linse auf, stößt das Bild kurz nach unten.
import { Vector3 } from "three/webgpu";
import type { StageRoom } from "../../world/stageTypes.ts";

const LEGS = ["l1", "l2", "l3", "r1", "r2", "r3"], DOWN = 0.012, LIFTED = 0.05;
/** Größter Stoß (m) bei einem Tritt aus 1 m Abstand, dahinter mit dem Quadrat schwächer */
const PUSH = 0.014, SETTLE = 9, SWING = 34;

/** `touch`: Ein Fuß setzt auf, `front` für die beiden vorderen */
export function createTread(room: StageRoom, touch: (at: Vector3, eye: Vector3, front: boolean) => void) {
  const soles = LEGS.flatMap((l) => { const node = room.node(`anchor:gefaehrt-${l}-sohle`); return node ? [{ node, up: false, front: l.endsWith("1") }] : []; }), at = new Vector3();
  let force = 0, since = 0;
  return {
    get shake() { return -force * Math.exp(-SETTLE * since) * Math.sin(SWING * since); },
    /** Nach einem Sprung hat niemand aufgesetzt. */
    reset() { for (const s of soles) s.up = false; },
    update(dt: number, eye: Vector3) {
      since += dt;
      for (const s of soles) {
        const { y } = s.node.getWorldPosition(at);
        if (s.up && y < DOWN) { const push = PUSH / Math.max(1, at.distanceToSquared(eye)); if (push > force * Math.exp(-SETTLE * since)) { force = push; since = 0; } s.up = false; touch(at, eye, s.front); }
        if (y > LIFTED) s.up = true;
      }
    },
  };
}
