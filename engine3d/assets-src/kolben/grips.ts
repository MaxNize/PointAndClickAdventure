// Was sie in den Händen hält: Klemmbrett in einer beliebigen Lage im Raum, Stift mit der Spitze auf einem Punkt des Bretts.
// Alle Rechnungen in Weltmaßen, `p.hand` und die Gelenke `prop_*` bekommen daraus ihre Werte.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { Poser } from "../kit/clip.ts";
import type { V3 } from "../kit/solid.ts";
import { HAND_ROLL } from "./body.ts";
import { BOARD, PALM } from "./measures.ts";

const RAD = Math.PI / 180;
/** Drehung des Bretts in der Grundhaltung: Der Unterarm ist gebeugt, das Brett hängt trotzdem senkrecht. */
export const HANG: V3 = [11, 0, 2];
/** Handfläche, von der `p.hand` ausgeht (kit/clip.ts). Kolbens Hand ist kleiner. */
const KIT_PALM = new Vector3(0, -0.075, 0.012), OWN_PALM = new Vector3(...PALM);
/** Drehung der Hand aus denselben Angaben wie `p.hand`. */
export const handTurn = ([x, y, z]: V3, roll = 0): Quaternion => new Quaternion().setFromEuler(new Euler(x * RAD, y * RAD, z * RAD, "YXZ")).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), roll * RAD));
const degrees = (q: Quaternion): V3 => { const e = new Euler().setFromQuaternion(q, "YXZ"); return [e.x / RAD, e.y / RAD, e.z / RAD]; };

export type Reach = { /** Mitte der eigenen Handfläche. */ at: V3; turn: V3; roll?: number; elbow?: V3; weight: number };
/** Wie `p.hand`, nur für ihre kleine Hand. `own` ersetzt die Handfläche durch einen anderen Punkt der Hand. */
export function palm(p: Poser, side: "l" | "r", { at, turn, roll = 0, elbow, weight }: Reach, own: Vector3 = OWN_PALM): Quaternion {
  const q = handTurn(turn, roll), shift = KIT_PALM.clone().sub(own).applyQuaternion(q);
  p.hand(side, { at: [at[0] + shift.x, at[1] + shift.y, at[2] + shift.z], turn, roll, elbow, weight });
  return q;
}

export type BoardPose = { /** Richtung der Schreibseite und des oberen Rands. */ face: V3; up: V3; /** Mitte des Bretts gegen die Handfläche. */ shift: V3 };
/** Dreht das Brett in der linken Hand, die Grundhaltung löst sich dabei. `hand` ist die Drehung der Hand bei vollem Gewicht. */
export function holdBoard(p: Poser, hand: Quaternion, { face, up, shift }: BoardPose, weight: number): void {
  const f = new Vector3(...face).normalize(), top = new Vector3(...up).addScaledVector(f, -f.dot(new Vector3(...up))).normalize(), across = top.clone().cross(f);
  const rest = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), BOARD.yaw * RAD), world = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across, top, f)).multiply(rest.invert()), back = hand.clone().invert();
  const move = new Vector3(...shift).sub(new Vector3(...BOARD.center).applyQuaternion(world)).applyQuaternion(back).multiplyScalar(weight);
  p.move("prop_l", move.x, move.y, move.z);
  const hang = handTurn(HANG);
  p.turn("prop_l", ...degrees(hang.clone().invert().multiply(hang.clone().slerp(back.multiply(world), weight))));
}
export const READ: BoardPose = { face: [0.12, 0.86, -0.5], up: [0.1, 0.5, 0.86], shift: [0.046, 0.034, 0.05] };
/** Hebt das Brett vor den Körper, Schreibseite zum Gesicht, linke Hand darunter. */
export function readBoard(p: Poser, at: V3, weight: number, pose: BoardPose = READ): void {
  holdBoard(p, palm(p, "l", { at, turn: [-78, 26, 0], roll: -HAND_ROLL.l - 62, elbow: [-0.7, -0.7, -0.15], weight }), pose, weight);
}
/** Punkt auf der Schreibseite: `x`, `y` in Metern von der Mitte. */
export function onBoard(center: V3, { face, up }: Pick<BoardPose, "face" | "up">, x: number, y: number, lift = 0): V3 {
  const f = new Vector3(...face).normalize(), top = new Vector3(...up).addScaledVector(f, -f.dot(new Vector3(...up))).normalize(), across = top.clone().cross(f);
  return new Vector3(...center).addScaledVector(across, x).addScaledVector(top, y).addScaledVector(f, BOARD.thick / 2 + 0.0035 + lift).toArray();
}
