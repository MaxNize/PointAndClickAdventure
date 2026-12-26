// Gesten im Sitzen: Wer spricht oder winkt, hebt die Hand von der Platte, die andere bleibt liegen. Wie weit ein Arm gerade etwas tut,
// sagt sein Abstand von der Ruhe im Clip `idle`. So gilt es für jeden Clip, ohne ihn zu kennen. Die Hand geht dabei immer über der
// Platte: Was der Clip tiefer führt, hebt sich auf sie.
import { MathUtils, Quaternion, Vector3, type AnimationClip, type Object3D } from "three";
import type { RestMeasures } from "./restMeasure.ts";

type Side = "l" | "r";
type Desk = { height: number; edge: number };
export type Arm = { side: Side; chain: { upper: Object3D; lower: Object3D; end: Object3D }; fingers: readonly Object3D[] };
/** Lage eines Arms im Bezug der Figur. `elbow`: Richtung von der Mitte zwischen Schulter und Hand zum Ellbogen */
type Pose = { wrist: Vector3; elbow: Vector3; hand: Quaternion; fingers: Quaternion[]; /** Abstand von der Ruhe im Clip, Anteil der Armlänge */ away: number };
export type Frame = {
  /** Welt in den Bezug der Figur: Mitte des Sitzes am Boden, +Z über die Platte */ local(v: Vector3): Vector3; turnedBack(q: Quaternion): Quaternion;
  put(arm: Arm, wrist: Vector3, hand: Quaternion, elbow: Vector3): void;
};

/** Ab diesem Anteil der Armlänge verlässt die Hand die Ruhe, und bei diesem führt allein der Clip */
const LEAVES = 0.12, FREE = 0.5;
/** Sinkt sie im Clip so tief (m) unter ihren Platz auf der Platte, legt sie sich ab, statt am Körper hinabzugehen */
const SINKS = [0.04, 0.2] as const;
/** So schnell löst sich die Hand und legt sich wieder ab (1/s), gedämpfte Feder als Formel, gleich bei jeder Bildrate */
const EASE = 16;
/** Vor der Kante fällt die Grenze so steil ab. Eine Stufe ließe die Hand springen, sobald ein Finger über die Kante ragt */
const SLOPE = 2.5, AIR = 0.004, /** So viel höher als in Ruhe bleibt eine Hand, die sich regt (m) */ LIFT = 0.04;

/** Ort des Handgelenks ab der Schulter, im Bezug ihres Elternknochens */
const wristOf = ({ lower, end }: Arm["chain"], upperTurn: Quaternion, lowerTurn: Quaternion, out: Vector3) => out.copy(end.position).applyQuaternion(lowerTurn).add(lower.position).applyQuaternion(upperTurn);

export function createGesture(m: RestMeasures, bone: (name: string) => Object3D, idle: AnimationClip | undefined, { local, turnedBack, put }: Frame) {
  const first = (o: Object3D) => { const track = idle?.tracks.find((t) => t.name === `${o.name}.quaternion`); return track ? new Quaternion().fromArray(track.values) : new Quaternion(); };
  const eased = { l: { x: 0, v: 0 }, r: { x: 0, v: 0 } }, calm = new Map<Side, Vector3>(), at = new Vector3();
  const calmOf = (side: Side, chain: Arm["chain"]) => { let c = calm.get(side); if (!c) calm.set(side, (c = wristOf(chain, first(chain.upper), first(chain.lower), new Vector3()))); return c; };
  const world = (o: Object3D) => local(o.getWorldPosition(new Vector3()));
  /** So weit liegt der tiefste Punkt von Hand und Ärmel unter der Platte */
  const under = (side: Side, { height, edge }: Desk) => m.arm[side].reduce((most, { bone: name, at: skin }) => {
    const { y, z } = local(bone(name).localToWorld(at.copy(skin)));
    return Math.max(most, height + AIR - SLOPE * Math.max(0, edge - 0.004 - z) - y);
  }, 0);
  const poseOf = ({ side, chain, fingers }: Arm): Pose => {
    const wrist = world(chain.end), elbow = world(chain.lower).sub(world(chain.upper).add(wrist).multiplyScalar(0.5)).normalize();
    return { wrist, elbow, hand: turnedBack(chain.end.getWorldQuaternion(new Quaternion())), fingers: fingers.map((f) => f.quaternion.clone()), away: wristOf(chain, chain.upper.quaternion, chain.lower.quaternion, new Vector3()).distanceTo(calmOf(side, chain)) / (chain.lower.position.length() + chain.end.position.length()) };
  };
  /** 0: Die Hand ruht. 1: Der Clip führt sie. Ohne `dt` gilt sofort, was der Clip gerade tut */
  const shareOf = (side: Side, clip: Pose, rest: Pose, dt?: number): number => {
    const to = MathUtils.smoothstep(clip.away, LEAVES, FREE) * (1 - MathUtils.smoothstep(rest.wrist.y - clip.wrist.y, ...SINKS)), s = eased[side], t = dt ?? 0;
    if (dt === undefined) { s.x = to; s.v = 0; }
    const d = s.x - to, c = s.v + EASE * d, e = Math.exp(-EASE * t);
    s.x = to + (d + c * t) * e; s.v = (s.v - EASE * c * t) * e;
    return s.x < 1e-3 ? 0 : Math.min(1, s.x);
  };
  return {
    /** Nach dem Clip, bevor der Arm in Ruhe liegt */ poseOf,
    /** Der Arm liegt in Ruhe. Führt ihn dorthin, wo der Clip ihn hatte, soweit der etwas mit ihm tut */
    play(arm: Arm, clip: Pose, desk?: Desk, dt?: number): void {
      const rest = poseOf(arm), share = shareOf(arm.side, clip, rest, dt);
      if (share === 0) return;
      const wrist = rest.wrist.clone().lerp(clip.wrist.clone().setY(Math.max(rest.wrist.y + LIFT, clip.wrist.y)), share), hand = rest.hand.clone().slerp(clip.hand, share), elbow = rest.elbow.clone().lerp(clip.elbow, share);
      arm.fingers.forEach((f, i) => { f.quaternion.slerp(clip.fingers[i]!, share); });
      put(arm, wrist, hand, elbow);
      for (let i = 0; desk && i < 3; i++) { const deep = under(arm.side, desk); if (deep < 5e-4) return; wrist.y += deep; put(arm, wrist, hand, elbow); }
    },
  };
}
