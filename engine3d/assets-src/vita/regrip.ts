// Vitas Bewegungen mit dem neuen Griff: In jedem Clip liegt der Kolben so in der rechten Hand (`_r`), dass die Finger ihn berühren.
// Körper, Arme und die freie Hand bleiben, wie sie sind.
import type { Matrix4} from "three";
import { AnimationClip, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import { createStage, FINGERS } from "../kit/import/poseStage.ts";
import type { Source, SourcePart } from "./source.ts";
import { BALL, FLASK, LONGER, NECK, NECK_FROM, NECK_TO } from "./flask.ts";
import { holdOf, turnsOf } from "../kit/figur/grip.ts";
import { smooth } from "../kit/figur/shape.ts";

/** Lage des Kolbens in der Hand in den Clips der Vorlage: am Hals und am Bauch */
const WAS = { neck: new Vector3(-0.027, -0.135, 0.008), ball: new Vector3(-0.0404, -0.041, -0.003) };

/** Längerer Hals am Kolben, für alle Teile, die an `prop_r` hängen */
export function longerNeck(source: Source, part: SourcePart): SourcePart {
  const names = source.bones.map((b) => b.name), prop = names.indexOf("prop_r"), liquid = names.indexOf("liquid"), into = source.inverses[prop]!, back = into.clone().invert(), position = part.position.slice(), p = new Vector3();
  let changed = false;
  for (let v = 0; v < position.length / 3; v++) {
    if (part.joint[v * 4] !== prop && part.joint[v * 4] !== liquid) continue;
    p.fromArray(position, v * 3).applyMatrix4(into); if (p.y < NECK_FROM) continue;
    p.y += LONGER * Math.min(1, (p.y - NECK_FROM) / (NECK_TO - NECK_FROM)); p.applyMatrix4(back).toArray(position, v * 3); changed = true;
  }
  return changed ? { ...part, position } : part;
}

export function regrip(source: Source, clips: readonly AnimationClip[]): AnimationClip[] {
  const stage = createStage({ ...source, clips: [...clips] }), at = (m: Matrix4) => new Vector3().setFromMatrixPosition(m), shift = { neck: at(NECK.pose).sub(WAS.neck), ball: at(BALL.pose).sub(WAS.ball) };
  const neck = holdOf(FLASK(NECK.pose), NECK.wish), ball = holdOf(FLASK(BALL.pose), BALL.wish), turns = FINGERS.map((f) => ({ f, neck: turnsOf(f, neck[f]), ball: turnsOf(f, ball[f]) }));
  return clips.map((clip) => {
    /** Wie weit der Kolben schon in der Handfläche liegt: Dort zeigt sein Hals von der Hand weg statt zu ihr hin. */
    const look = (t: number) => { stage.load(clip.name, t); const { quaternion, position } = stage.bone("prop_r"), up = new Vector3(0, 1, 0).applyQuaternion(quaternion); return { palm: smooth(20, 72, (Math.acos(Math.min(1, Math.max(-1, up.y))) * 180) / Math.PI), position: position.clone() }; };
    const count = Math.max(1, Math.ceil(clip.duration * 30)), times = Array.from({ length: count + 1 }, (_, i) => (i / count) * clip.duration), seen = times.map(look), prop = seen.flatMap(({ palm, position }) => position.addScaledVector(shift.neck, 1 - palm).addScaledVector(shift.ball, palm).toArray());
    const steady = seen.every(({ palm }) => palm === seen[0]!.palm), keys = steady ? [0, count] : times.map((_, i) => i);
    const fingers = turns.flatMap(({ f, neck: a, ball: b }) => [0, 1, 2].map((i) => new QuaternionKeyframeTrack(`${f}_r_${i}.quaternion`, keys.map((k) => times[k]!), keys.flatMap((k) => new Quaternion().slerpQuaternions(a[i]!, b[i]!, seen[k]!.palm).toArray()))));
    const own = new Set([...fingers.map((t) => t.name), "prop_r.position"]), out = new AnimationClip(clip.name, clip.duration, [...clip.tracks.filter((t) => !own.has(t.name)), new VectorKeyframeTrack("prop_r.position", times, prop), ...fingers]);
    out.userData = clip.userData;
    return out;
  });
}
