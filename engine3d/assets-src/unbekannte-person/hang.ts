// Hängende Hände: Die Lieferung spreizt die Finger. Hier liegen sie beieinander und rollen sich weich ein, wo die Hand nur hängt. Arme und
// Handgelenke bleiben in jedem Bild, wo sie sind, und jede Geste (Winken, Zeigen, Vorstellen) behält ihre gelieferten Finger.
import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, type KeyframeTrack } from "three";
import type { Source } from "../kit/import/read.ts";
import { clamp, mix, smooth } from "../kit/figur/shape.ts";

const DEG = Math.PI / 180;
/** Je Finger: Neigung zum Nachbarn hin, Beugung der drei Glieder in Grad. So hängt eine Hand, die nichts tut. */
const LOOSE: Readonly<Record<string, readonly [lean: number, ...curl: [number, number, number]]>> = { index: [1.5, 17, 27, 16], middle: [0, 21, 31, 18], ring: [-1, 25, 34, 20], pinky: [-2.5, 28, 35, 21] };
/** Beugung des mittleren Glieds in der Lieferung: ab hier ist die Hand geöffnet, bis dahin hängt sie */
const OPEN = 15, HANGS = 24;
const JOINT = /^(index|middle|ring|pinky)_([lr])_([012])\.quaternion$/;

export function hanging(source: Source): AnimationClip[] {
  const rest = new Map(source.bones.map((b) => [b.name, b.quaternion] as const)), q = new Quaternion(), aim = new Quaternion(), turn = new Euler();
  /** Drehung gegenüber der Bindehaltung an der Stelle `i` */
  const own = (track: KeyframeTrack, i: number): Quaternion => { q.fromArray(track.values, i * 4).premultiply(rest.get(track.name.split(".")[0]!)!.clone().invert()); return q.w < 0 ? q.set(-q.x, -q.y, -q.z, -q.w) : q; };
  const bend = (r: Quaternion): number => (2 * Math.abs(Math.asin(clamp(r.z, -1, 1)))) / DEG;
  return source.clips.map((clip) => {
    const at = (name: string) => clip.tracks.find((t) => t.name === `${name}.quaternion`);
    const tracks = clip.tracks.map((track) => {
      const [, finger, side, joint] = JOINT.exec(track.name) ?? [], lead = side && at(`middle_${side}_1`);
      if (!finger || !lead) return track;
      const [lean, ...curl] = LOOSE[finger]!, sign = side === "l" ? 1 : -1, k = Number(joint), values = Float32Array.from(track.values), bone = rest.get(track.name.split(".")[0]!)!;
      for (let i = 0; i < track.times.length; i++) {
        // Beim Gehen öffnet die Lieferung die Hand im Takt ein wenig, das bleibt als kleiner Ausschlag
        const now = bend(own(lead, Math.min(lead.times.length - 1, i))), share = clip.name === "walk" ? 1 : smooth(OPEN, HANGS, now), swing = mix(0.8, 1, clamp(now / 25));
        aim.setFromEuler(turn.set(k ? 0 : lean * DEG, 0, sign * curl[k]! * swing * DEG));
        bone.clone().multiply(own(track, i).clone().slerp(aim, share)).toArray(values, i * 4);
      }
      return new QuaternionKeyframeTrack(track.name, Array.from(track.times), Array.from(values));
    });
    const next = new AnimationClip(clip.name, clip.duration, tracks);
    next.userData = clip.userData;
    return next;
  });
}
