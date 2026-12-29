// Beim Jubeln streifen Dominaes Finger seine Haarspitzen, sie standen schon im Entwurf kurz darin. Ist eine Hand neben dem Kopf, kippt
// ihr Unterarm deshalb wenige Grad nach außen, weich mit der Höhe der Hand. Alle anderen Spuren bleiben gleich.
import { AnimationMixer, Quaternion, QuaternionKeyframeTrack } from "three";
import { SIDES } from "../kit/figur/limbs.ts";
import { smooth, v3 } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";

const CLIP = "jubeln", /** Größte Drehung, in Grad */ LEAN = 7, /** Höhe des Handgelenks gegen das Kopfgelenk, ab der es beginnt und voll gilt, in Metern */ FROM = -0.16, FULL = 0.1;

export function withFreeHands(source: Source): Source {
  const { root, bones } = source, spot = (name: string) => bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0)), clip = source.clips.find((c) => c.name === CLIP)!, next = clip.clone(), mixer = new AnimationMixer(root);
  mixer.clipAction(clip).play();
  next.tracks = clip.tracks.map((track) => {
    const side = SIDES.find((s) => track.name === `forearm_${s}.quaternion`);
    if (!side) return track;
    const parent = bones.find((b) => b.name === `upperarm_${side}`)!, values = Array.from(track.times).flatMap((t, i) => {
      mixer.setTime(Math.min(t, clip.duration - 1e-4)); root.updateWorldMatrix(true, true);
      const wrist = spot(`hand_${side}`), head = spot("head"), way = wrist.clone().sub(spot(`forearm_${side}`)), angle = (LEAN * Math.PI / 180) * smooth(FROM, FULL, wrist.y - head.y);
      const axis = way.cross(wrist.clone().sub(head).setY(0)).normalize().applyQuaternion(parent.getWorldQuaternion(new Quaternion()).invert());
      return new Quaternion().setFromAxisAngle(axis, angle).multiply(new Quaternion().fromArray(track.values, i * 4)).toArray();
    });
    return new QuaternionKeyframeTrack(track.name, track.times, values);
  });
  next.userData = clip.userData;
  mixer.stopAllAction(); mixer.uncacheRoot(root); root.updateWorldMatrix(true, true);
  return { ...source, clips: source.clips.map((c) => (c === clip ? next : c)) };
}
