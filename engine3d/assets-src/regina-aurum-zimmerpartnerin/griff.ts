// Regina hält das Rädchen am Docht: Daumen gegen Zeige- und Mittelfinger, die anderen beiden Finger locker gebeugt. Alles im Bezug
// der Hand `r`. Gesucht ist die Haltung so, dass die Kuppen den Rand (12 mm Halbmesser) berühren und kein Glied im Rad steckt.
import { Matrix4, Quaternion, type Vector3 } from "three";
import { FINGERS, v3, yxz, type Stage, type Turns } from "../kit/import/poseStage.ts";

type V3 = readonly [number, number, number];
type Finger = (typeof FINGERS)[number];
/** Drehung je Glied in Grad gegen die gestreckte Hand */
const PINCH: Readonly<Record<Finger, readonly [V3, V3, V3]>> = {
  thumb: [[-3, 26.5, -17], [10.3, -8.3, -7.2], [9.8, -7.8, -6.9]],
  index: [[0, -8.1, -15.6], [0, 0, -50.5], [0, 0, -27.8]],
  middle: [[0, 13.1, -41.7], [0, 0, -41.1], [0, 0, -22.6]],
  ring: [[2, 6, -55], [2, 2, -52], [1, 1, -30]],
  pinky: [[3, 10, -60], [4, 4, -55], [2, 2, -32]],
};
/** Mitte des Rades und seine Achse, zur Lampe hin */
const WHEEL = v3(-0.0292, -0.055, 0.0264), AXIS = v3(-0.483, -0.505, 0.716).normalize(), PALM = v3(-1, 0, 0);

export const pinch: Turns = new Map(FINGERS.flatMap((f) => PINCH[f].map((turn, i) => [`${f}_r_${i}`, yxz(...turn)] as const)));
/** Offene Hand kurz vor dem Rad: Daumen ab, Finger fast gestreckt */
export const open: Turns = new Map(FINGERS.flatMap((f) => PINCH[f].map(([x, y, z], i) => [`${f}_r_${i}`, f === "thumb" ? yxz(x - 3, y + 6, z * 0.6) : yxz(x, y, z * 0.62)] as const)));

const basis = (z: Vector3, y: Vector3) => { const up = y.clone().addScaledVector(z, -y.dot(z)).normalize(); return new Matrix4().makeBasis(up.clone().cross(z), up, z); };
/** Handgelenk und Hand, wenn das Rad bei `wheel` sitzt und seine Achse nach `axis` zeigt. `roll` in Grad: 0 mit der Handfläche nach unten, darunter kommt der Daumen nach oben. */
export function handAt(wheel: Vector3, axis: Vector3, roll: number): { wrist: Vector3; hand: Quaternion } {
  const own = basis(AXIS, PALM), world = basis(axis, v3(0, -1, 0));
  const hand = new Quaternion().setFromRotationMatrix(world.multiply(own.invert())).premultiply(new Quaternion().setFromAxisAngle(axis, (roll * Math.PI) / 180));
  return { wrist: wheel.clone().sub(WHEEL.clone().applyQuaternion(hand)), hand };
}

/** Finger der Hand `r`: aus der Haltung davor über die offene Hand zum geschlossenen Griff */
export function closeHand(stage: Stage, before: Turns, opened: number, closed: number): void {
  stage.fingers("r", before, open, opened);
  if (closed > 0) for (const [name, turn] of pinch) stage.bone(name).quaternion.slerp(turn, closed);
}
