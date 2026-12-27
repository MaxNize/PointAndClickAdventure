// Hängende Hände: Die Lieferung spreizt die Finger. Hier liegen sie beieinander und rollen sich weich ein, wo die Hand nur hängt. Arme und
// Handgelenke bleiben in jedem Bild, wo sie sind, und jede Geste (Winken, Zeigen, Vorstellen) behält ihre gelieferten Finger.
import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, QuaternionLinearInterpolant, type KeyframeTrack } from "three";
import type { Source } from "../kit/import/read.ts";
import { clamp, keyed, mix, smooth } from "../kit/figur/shape.ts";

const DEG = Math.PI / 180;
/** Je Finger: Neigung zum Nachbarn hin, Beugung der drei Glieder in Grad. So hängt eine Hand, die nichts tut. */
const LOOSE: Readonly<Record<string, readonly [lean: number, ...curl: [number, number, number]]>> = { index: [1.5, 17, 27, 16], middle: [0, 21, 31, 18], ring: [-1, 25, 34, 20], pinky: [-2.5, 28, 35, 21] };
/** Beugung des mittleren Glieds in der Lieferung: ab hier ist die Hand geöffnet, bis dahin hängt sie */
const OPEN = 15, HANGS = 24;
/**
 * Wo eine Hand am Mantel anliegt, geben die Finger nach, statt darin zu versinken: so viel Grad gehen sie dort auf, über die Zeit der Bewegung.
 * `joints` verteilt das auf die drei Glieder. Winken: Der Körper neigt sich zur hängenden Linken. Vorstellen: Die Rechte streift erst die
 * Hüfte und liegt dann auf der Brust.
 */
const GIVES: Readonly<Record<string, { side: string; joints: readonly [number, number, number]; by: (t: number) => number }>> = {
  winken: { side: "l", joints: [1, 0.55, 0.3], by: keyed([[0, 0], [0.6, 30], [2.1, 30], [2.7, 0]]) },
  vorstellen: { side: "r", joints: [1, 0.3, 0.1], by: keyed([[0, 0], [0.18, 26], [0.36, 6], [0.5, 6], [0.7, 12], [1.5, 13], [1.66, 0]]) },
};
/** Eine ruhende Hand hat in der Lieferung nur Anfang und Ende. Damit sie zwischendurch nachgeben kann, bekommt sie 15 Stellen je Sekunde. */
function dense(track: KeyframeTrack, seconds: number): KeyframeTrack {
  const steps = Math.ceil(seconds * 15), read = new QuaternionLinearInterpolant(track.times, track.values, 4), times = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * seconds);
  return new QuaternionKeyframeTrack(track.name, times, times.flatMap((t) => Array.from(read.evaluate(t) as ArrayLike<number>)));
}
const JOINT = /^(index|middle|ring|pinky)_([lr])_([012])\.quaternion$/;

/** Zu welchem Finger, welcher Seite und welchem Glied eine Spur gehört, und wie weit es in jedem Augenblick am Mantel nachgibt */
type Joint = { finger: string; side: string; k: number; gives: ((t: number) => number) | undefined };
function jointOf(track: string, clip: string): Joint | undefined {
  const found = JOINT.exec(track);
  if (!found) return undefined;
  const [finger, side, joint] = found.slice(1) as [string, string, string], k = Number(joint), own = GIVES[clip];
  return { finger, side, k, gives: own?.side === side ? (t) => own.by(t) * own.joints[k]! : undefined };
}

export function hanging(source: Source): AnimationClip[] {
  const rest = new Map(source.bones.map((b) => [b.name, b.quaternion] as const)), q = new Quaternion(), aim = new Quaternion(), turn = new Euler();
  /** Drehung gegenüber der Bindehaltung an der Stelle `i` */
  const own = (track: KeyframeTrack, i: number): Quaternion => { q.fromArray(track.values, i * 4).premultiply(rest.get(track.name.split(".")[0]!)!.clone().invert()); return q.w < 0 ? q.set(-q.x, -q.y, -q.z, -q.w) : q; };
  const bend = (r: Quaternion): number => (2 * Math.abs(Math.asin(clamp(r.z, -1, 1)))) / DEG;
  const loosened = (given: KeyframeTrack, middle: KeyframeTrack, { finger, side, k, gives }: Joint, { name, duration }: AnimationClip): KeyframeTrack => {
    const [track, lead] = gives ? [dense(given, duration), dense(middle, duration)] : [given, middle], [lean, ...curl] = LOOSE[finger]!, sign = side === "l" ? 1 : -1, values = Float32Array.from(track.values), bone = rest.get(track.name.split(".")[0]!)!;
    for (let i = 0; i < track.times.length; i++) {
      // Beim Gehen öffnet die Lieferung die Hand im Takt ein wenig, das bleibt als kleiner Ausschlag
      const now = bend(own(lead, Math.min(lead.times.length - 1, i))), open = gives ? gives(track.times[i]!) : 0, share = name === "walk" ? 1 : smooth(OPEN, HANGS, now), swing = mix(0.8, 1, clamp(now / 25));
      aim.setFromEuler(turn.set(k ? 0 : lean * DEG, 0, sign * curl[k]! * swing * DEG));
      bone.clone().multiply(own(track, i).clone().slerp(aim, share)).multiply(aim.setFromEuler(turn.set(0, 0, -sign * open * DEG))).toArray(values, i * 4);
    }
    return new QuaternionKeyframeTrack(track.name, Array.from(track.times), Array.from(values));
  };
  return source.clips.map((clip) => {
    const tracks = clip.tracks.map((track) => {
      const joint = jointOf(track.name, clip.name), middle = joint && clip.tracks.find((t) => t.name === `middle_${joint.side}_1.quaternion`);
      return joint && middle ? loosened(track, middle, joint, clip) : track;
    });
    const next = new AnimationClip(clip.name, clip.duration, tracks);
    next.userData = clip.userData;
    return next;
  });
}
