// Iuvares freie Hand hängt neben dem Kittel. In der Lieferung streifte sie im Stand durch das Tuch. Der Arm rückt deshalb um wenige Grad vom
// Körper ab. Je weiter die Hand vom Kittel weg ist, desto weniger davon gilt: Die gehobene Hand bleibt, wie sie ist.
import { type AnimationClip, AnimationMixer, Quaternion, QuaternionKeyframeTrack } from "three";
import { smooth, v3 } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";

/** Drehung nach außen in Grad, um die Achse von hinten nach vorn */
const TURNS: Readonly<Record<string, number>> = { upperarm_r: 2.2, hand_r: 2.4 };
/** Bis hierhin gilt die Hand als am Kittel, ab da als frei, in Metern */
const NEAR = 0.03, FREE = 0.16;
/** Im Gang schwingt der Arm schon fast vorbei. Dort gilt immer derselbe Anteil, damit der Schwung gleich bleibt */
const WALK = 0.75;

export function withFreeHand(source: Source): Source {
  const { root, bones } = source, mixer = new AnimationMixer(root), find = (name: string) => bones.find((b) => b.name === name)!, wrist = find("hand_r"), body = find("spine");
  const pose = (clip: AnimationClip, t: number) => { mixer.clipAction(clip).play(); mixer.setTime(Math.min(t, clip.duration - 1e-4)); root.updateWorldMatrix(true, true); }, stop = (clip: AnimationClip) => { mixer.stopAllAction(); mixer.uncacheClip(clip); }, place = () => body.worldToLocal(wrist.getWorldPosition(v3(0, 0, 0)));
  const idle = source.clips.find((c) => c.name === "idle")!;
  pose(idle, 0);
  // Einmal im Stand berechnet, jede Drehung im Raum des übergeordneten Gelenks
  const home = place(), turns = new Map(Object.entries(TURNS).map(([name, degrees]) => { const axis = v3(0, 0, 1).applyQuaternion(find(name).parent!.getWorldQuaternion(new Quaternion()).invert()); return [name, new Quaternion().setFromAxisAngle(axis, (degrees * Math.PI) / 180)] as const; }));
  stop(idle);
  const clips = source.clips.map((clip) => {
    const known = new Map<number, number>(), share = (t: number) => { if (clip.name === "walk") return WALK; pose(clip, t); return 1 - smooth(NEAR, FREE, place().distanceTo(home)); }, shareAt = (t: number) => known.get(t) ?? known.set(t, share(t)).get(t)!, next = clip.clone();
    next.tracks = clip.tracks.map((track) => {
      const turn = turns.get(track.name.replace(".quaternion", ""));
      return turn && track.name.endsWith(".quaternion") ? new QuaternionKeyframeTrack(track.name, track.times, Array.from(track.times).flatMap((t, i) => new Quaternion().slerp(turn, shareAt(t)).multiply(new Quaternion().fromArray(track.values, i * 4)).toArray())) : track;
    });
    next.userData = clip.userData;
    stop(clip);
    return next;
  });
  root.updateWorldMatrix(true, true);
  return { ...source, clips };
}
