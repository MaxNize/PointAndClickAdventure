// Beide Hände am Stiel: aus der Lage des Mopps folgen Fäuste, Arme und das Gelenk `prop_r`. Die Finger der linken Hand sind die der
// rechten, gespiegelt, denn nur die rechte hält in der Lieferung einen Stiel.
import type { Vector3 } from "three";
import { Matrix4, Quaternion } from "three";
import { FINGERS, v3, type Side, type Stage, type Turns } from "../kit/import/poseStage.ts";
import { fail } from "../kit/import/read.ts";
import { MOP_AT } from "./kette.ts";

/** Stiel in der Faust, im Bezug der rechten Hand: Mitte der Faust, Richtung nach oben. Aus dem Clip `walk` der Lieferung */
const PALM = v3(-0.017, -0.067, 0), CHANNEL = v3(0, 0.1045, 0.9945).normalize();
/** So weit darf ein gestreckter Arm die Faust verfehlen, in Metern */
const REACH = 0.004;
const SIGN = { l: -1, r: 1 } as const;
export type Stick = { /** Wo die Fransen aufliegen */ floor: Vector3; /** Richtung des Stiels nach oben, Länge 1 */ axis: Vector3 };
/** Fäuste auf dem Stiel in Metern über `prop_r`, die linke liegt oben */
export type Grips = { l: number; r: number };
export type Elbows = Record<Side, Vector3>;

/** Ort auf dem Stiel, `y` in den Maßen von `prop_r` */
export const onStick = ({ floor, axis }: Stick, y: number): Vector3 => floor.clone().addScaledVector(axis, y - MOP_AT.floor);

/** Stiel vom Boden durch die obere Faust. `reach`: Abstand der Fransen vom Körper am Boden. Die Höhe der Faust folgt daraus, so rutscht sie nicht. */
export function stickFrom(upper: Vector3, turn: number, reach: number, grip: number): Stick {
  const length = grip - MOP_AT.floor, out = v3(Math.sin(turn) * reach, 0, Math.cos(turn) * reach), top = Math.sqrt(length * length - reach * reach);
  return { floor: v3(upper.x, 0, upper.z).add(out), axis: v3(0, top, 0).sub(out).divideScalar(length) };
}

const basis = (y: Vector3, z: Vector3) => new Matrix4().makeBasis(y.clone().cross(z), y, z);
/** Daumen oben am Stiel, der Handrücken in Verlängerung des Unterarms */
function fist(axis: Vector3, toElbow: Vector3): Quaternion {
  const across = toElbow.clone().addScaledVector(axis, -toElbow.dot(axis)).normalize(), own = v3(0, 1, 0).addScaledVector(CHANNEL, -CHANNEL.y).normalize();
  return new Quaternion().setFromRotationMatrix(basis(across, axis).multiply(basis(own, CHANNEL).invert()));
}

function place(stage: Stage, side: Side, stick: Stick, at: number, elbow: Vector3): void {
  const spot = onStick(stick, at), palm = PALM.clone().setX(PALM.x * SIGN[side]);
  // Der Ellbogen folgt der Hand und die Hand dem Ellbogen: nach drei Runden steht beides
  let guess = stage.at(`upperarm_${side}`).lerp(spot, 0.5).addScaledVector(elbow, 0.12);
  let miss = 0;
  for (let i = 0; i < 3; i++) {
    const turn = fist(stick.axis, guess.sub(spot));
    miss = stage.arm(side, spot.clone().sub(palm.clone().applyQuaternion(turn)), turn, elbow);
    guess = stage.at(`forearm_${side}`);
  }
  if (miss > REACH) fail("figure.stage-reach", `Hand ${side} ist ${(miss * 1000).toFixed(0)} mm vom Stiel weg`);
}

const mirrored = (hand: Turns): Turns => new Map([...hand].filter(([n]) => /_r_\d$/.test(n)).map(([n, q]) => [n.replace("_r_", "_l_"), new Quaternion(q.x, -q.y, -q.z, q.w)]));

/** `closed`: Haltung, in der die rechte Hand den Stiel hält */
export function createGrip(stage: Stage, closed: Turns): (stick: Stick, grips: Grips, elbows: Elbows) => void {
  const left = mirrored(closed), prop = stage.bone("prop_r");
  if (FINGERS.some((f) => !left.has(`${f}_l_0`))) fail("figure.stage-bone", "der rechten Hand fehlen Finger");
  return (stick, grips, elbows) => {
    place(stage, "r", stick, grips.r, elbows.r); place(stage, "l", stick, grips.l, elbows.l);
    stage.fingers("l", left, left, 0);
    prop.position.copy(PALM).addScaledVector(CHANNEL, -grips.r);
    prop.updateWorldMatrix(false, true);
  };
}
