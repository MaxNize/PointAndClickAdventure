// Gewicht des Gefährts: Setzt ein Fuß nahe der Linse auf, stößt das Bild kurz nach unten.
import { Vector3 } from "three/webgpu";
import type { StageRoom } from "../../world/stageTypes.ts";

const LEGS = ["l1", "l2", "l3", "r1", "r2", "r3"], DOWN = 0.012, LIFTED = 0.05;
/** Größter Stoß (m) bei einem Tritt aus 1 m Abstand, dahinter mit dem Quadrat schwächer */
const PUSH = 0.014, SETTLE = 9, SWING = 34;

export function createTread(room: StageRoom) {
  const soles = LEGS.flatMap((l) => { const node = room.node(`anchor:gefaehrt-${l}-sohle`); return node ? [{ node, up: false }] : []; }), at = new Vector3();
  let force = 0, since = 0;
  return {
    get shake() { return -force * Math.exp(-SETTLE * since) * Math.sin(SWING * since); },
    update(dt: number, eye: Vector3) {
      since += dt;
      for (const s of soles) {
        const { y } = s.node.getWorldPosition(at);
        if (s.up && y < DOWN) { const push = PUSH / Math.max(1, at.distanceToSquared(eye)); if (push > force * Math.exp(-SETTLE * since)) { force = push; since = 0; } s.up = false; }
        if (y > LIFTED) s.up = true;
      }
    },
  };
}
