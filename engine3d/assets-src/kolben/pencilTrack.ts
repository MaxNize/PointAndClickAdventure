// Der Bleistift wandert vom Haar in die Hand und zurück. Dafür gibt es ihn zweimal: `prop_head` im Haar, `prop_r` im
// Oberkörper versteckt. Solange sie schreibt, sind die Rollen vertauscht, denn der Kopf darf sich frei zu jemandem drehen
// und die Hand trotzdem ihren Stift behalten. Getauscht wird in einem Bild, während die Hand ihn vom Kopf wegzieht.
import { AnimationMixer, Group, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack, type AnimationClip, type Bone } from "three";
import type { Rig } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { at, PENCIL } from "./measures.ts";

export type PencilTimes = { /** Hand schließt sich um den Stift, zieht ihn heraus, setzt an, hebt ab, steckt ihn zurück. */ grab: number; swap: number; ready: number; leave: number; swapBack: number; put: number };
/** Lage des Stifts in der schreibenden Hand, im Bezug des Handgelenks in Ruhe: Griffstelle und Richtung der Spitze. */
export const WRITE = { grip: [-0.0225, -0.066, 0.001] as V3, toward: [-0.43, -0.8, -0.36] as V3, /** Griff bis Spitze */ lead: 0.056 };
const LENGTH = new Vector3(...PENCIL.tip).distanceTo(new Vector3(...PENCIL.end)), UP = new Vector3(0, 1, 0), ONE = new Vector3(1, 1, 1);
/** Spitze des Stifts in der Hand. */
export const TIP = new Vector3(...WRITE.toward).normalize().multiplyScalar(WRITE.lead).add(new Vector3(...WRITE.grip));
/** Versteck im Kopf: senkrecht hinter dem Gesicht bis in den Dutt. */
const HIDDEN = at(0, 202, 4), HIDDEN_UP = new Vector3(...at(0, 70, -24)).sub(new Vector3(...HIDDEN)).normalize();

const smooth = (a: number, b: number, t: number) => { const s = Math.min(1, Math.max(0, (t - a) / (b - a))); return s * s * (3 - 2 * s); };

export function addPencil(clip: AnimationClip, rig: Rig, { grab, swap, ready, leave, swapBack, put }: PencilTimes, fps: number): AnimationClip {
  const bones = rig.skeleton(), root = bones.get("root")!, scene = new Group(), mixer = new AnimationMixer(scene), bone = (n: string): Bone => bones.get(n)!;
  scene.add(root);
  mixer.clipAction(clip).play();
  const pose = (t: number) => { mixer.setTime(Math.min(t, clip.duration - 1e-6)); scene.updateMatrixWorld(true); };
  const direction = new Vector3(...PENCIL.tip).sub(new Vector3(...PENCIL.end)).normalize(), turned = (d: Vector3) => new Quaternion().setFromUnitVectors(direction, d);
  // Beide Stifte haben im Haar bzw. im Versteck Drehung null. Für den zweiten kommt seine eigene Richtung (senkrecht) dazu
  const spareTurn = new Quaternion().setFromUnitVectors(UP, direction), headRest = bone("prop_head").position.clone(), chestRest = bone("prop_r").position.clone();
  const inHair = (t: number) => { pose(t); return bone("hand_r").matrixWorld.clone().invert().multiply(new Matrix4().multiplyMatrices(bone("head").matrixWorld, new Matrix4().makeTranslation(headRest))); };
  const taken = inHair(grab), given = inHair(put), toward = new Vector3(...WRITE.toward).normalize();
  const write = new Matrix4().compose(TIP.clone().addScaledVector(toward, -LENGTH), turned(toward), ONE);
  const between = (from: Matrix4, to: Matrix4, w: number) => {
    // Gemischt wird um die Griffstelle, nicht um das Stiftende: Sonst rutscht der Stift durch die Finger
    const [pa, qa, pb, qb] = [new Vector3(), new Quaternion(), new Vector3(), new Quaternion()];
    from.decompose(pa, qa, new Vector3()); to.decompose(pb, qb, new Vector3());
    const hold = LENGTH - WRITE.lead, q = qa.clone().slerp(qb, w), grip = pa.addScaledVector(direction.clone().applyQuaternion(qa), hold).lerp(pb.addScaledVector(direction.clone().applyQuaternion(qb), hold), w);
    return new Matrix4().compose(grip.addScaledVector(direction.clone().applyQuaternion(q), -hold), q, ONE);
  };
  const count = Math.round(clip.duration * fps), times: number[] = [], out = { head: { p: [] as number[], q: [] as number[] }, spare: { p: [] as number[], q: [] as number[] } };
  for (let i = 0; i <= count; i++) {
    const t = (i / count) * clip.duration, held = t >= grab && t <= put, swapped = t >= swap && t <= swapBack;
    pose(t);
    const local = held ? (t < (ready + leave) / 2 ? between(taken, write, smooth(grab, ready, t)) : between(write, given, smooth(leave, put, t))) : undefined, world = local && bone("hand_r").matrixWorld.clone().multiply(local);
    const put1 = (target: { p: number[]; q: number[] }, m: Matrix4 | undefined, restAt: Vector3, own?: Quaternion) => { const p = restAt.clone(), q = new Quaternion(); if (m) { m.decompose(p, q, new Vector3()); if (own) q.multiply(own); } if (target.q.length && q.dot(new Quaternion().fromArray(target.q, target.q.length - 4)) < 0) q.set(-q.x, -q.y, -q.z, -q.w); target.p.push(...p.toArray()); target.q.push(...q.toArray()); };
    times.push(t);
    const inside = new Matrix4().compose(new Vector3(...HIDDEN).sub(new Vector3(...rig.at("head"))), turned(HIDDEN_UP), ONE);
    put1(out.head, swapped ? inside : world && bone("head").matrixWorld.clone().invert().multiply(world), headRest);
    put1(out.spare, swapped && world ? bone("chest").matrixWorld.clone().invert().multiply(world) : undefined, chestRest, spareTurn);
  }
  const round = (list: number[]) => list.map((v) => Math.round(v * 1e6) / 1e6);
  for (const [name, o] of [["prop_head", out.head], ["prop_r", out.spare]] as const) clip.tracks.push(new QuaternionKeyframeTrack(`${name}.quaternion`, times, round(o.q)), new VectorKeyframeTrack(`${name}.position`, times, round(o.p)));
  return clip;
}
