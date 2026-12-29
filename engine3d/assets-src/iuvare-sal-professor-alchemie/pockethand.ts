// Iuvares Taschenhand (Gelenke `_l`, im Bild links). Im Entwurf hielt sie zwei Zentimeter neben der Hüfte an, die Tasche hing daran wie ein Korb.
// Der Arm lässt sie tiefer und näher an den Körper sinken, so steckt sie im Kittel. In jeder Bewegung liegt sie gleich an der Hüfte, deshalb
// gilt eine Verschiebung für alle. Neu gerechnet sind nur Oberarm, Unterarm und die Drehung der Hand.
import { type AnimationClip, AnimationMixer, type Object3D, Quaternion, QuaternionKeyframeTrack, type Vector3 } from "three";
import { v3 } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";

/** Weg der Hand in der Ruhe der Hüfte: zum Körper, nach unten, nach vorn */
export const SUNK = [0.015, -0.014, 0.005] as const;
const ARM = ["upperarm_l", "forearm_l", "hand_l"] as const;

const spot = (o: Object3D): Vector3 => o.getWorldPosition(v3(0, 0, 0)), facing = (o: Object3D): Quaternion => o.getWorldQuaternion(new Quaternion());
/** Dreht ein Gelenk so wenig wie möglich, bis `from` von ihm aus dorthin zeigt, wo `to` liegt. Die Verdrehung des Arms bleibt */
function aim(bone: Object3D, from: Vector3, to: Vector3): void {
  const at = spot(bone), turn = new Quaternion().setFromUnitVectors(from.clone().sub(at).normalize(), to.clone().sub(at).normalize());
  bone.quaternion.copy(facing(bone.parent!).invert().multiply(turn).multiply(facing(bone))); bone.updateWorldMatrix(false, true);
}
/** Neuer Ort des Ellbogens: gleiche Längen, Beugung in derselben Ebene */
function elbowFor(shoulder: Vector3, elbow: Vector3, wrist: Vector3, goal: Vector3): Vector3 {
  const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(wrist), way = goal.clone().sub(shoulder), d = Math.min((a + b) * 0.9995, way.length()), axis = way.normalize(), along = (a * a - b * b + d * d) / (2 * d), out = elbow.clone().sub(shoulder);
  return shoulder.clone().addScaledVector(axis, along).addScaledVector(out.addScaledVector(axis, -out.dot(axis)).normalize(), Math.sqrt(Math.max(0, a * a - along * along)));
}

export function withPocketHand(source: Source): Source {
  const { root, bones } = source, mixer = new AnimationMixer(root), find = (name: string) => bones.find((b) => b.name === name)!, [upper, lower, end] = ARM.map((name): Object3D => find(name)) as [Object3D, Object3D, Object3D], hips = find("hips"), rest = bones.map((b) => ({ b, q: b.quaternion.clone(), p: b.position.clone() }));
  const clips = source.clips.map((clip): AnimationClip => {
    const next = clip.clone(), known = new Map<number, readonly Quaternion[]>();
    mixer.clipAction(clip).play();
    const solved = (t: number): readonly Quaternion[] => {
      const old = known.get(t);
      if (old) return old;
      mixer.setTime(Math.min(t, clip.duration - 1e-5)); root.updateWorldMatrix(true, true);
      const arm = [upper, lower].map((o) => o.quaternion.clone()), held = facing(end), goal = spot(end).add(v3(...SUNK).applyQuaternion(facing(hips)));
      aim(upper, spot(lower), elbowFor(spot(upper), spot(lower), spot(end), goal)); aim(lower, spot(end), goal);
      const own = [upper.quaternion.clone(), lower.quaternion.clone(), facing(lower).invert().multiply(held)];
      // Der Mixer schreibt nur, was sich ändert: Ohne das stünde ein ruhiger Arm im nächsten Bild schon verschoben da
      upper.quaternion.copy(arm[0]!); lower.quaternion.copy(arm[1]!);
      known.set(t, own);
      return own;
    };
    next.tracks = clip.tracks.map((track) => { const k = ARM.findIndex((name) => track.name === `${name}.quaternion`); return k < 0 ? track : new QuaternionKeyframeTrack(track.name, track.times, Array.from(track.times).flatMap((t) => solved(t)[k]!.toArray())); });
    next.userData = clip.userData;
    mixer.stopAllAction(); mixer.uncacheClip(clip);
    return next;
  });
  for (const { b, q, p } of rest) { b.quaternion.copy(q); b.position.copy(p); }
  root.updateWorldMatrix(true, true);
  return { ...source, clips };
}
