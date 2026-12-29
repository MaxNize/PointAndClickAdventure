// Fabulas rechte Hand liegt beim Lesen auf dem Buch und blättert beim Erzählen darin. Die Seiten sind gewölbt und höher als im Entwurf,
// deshalb hebt sich der Unterarm um wenige Grad, bis die Finger aufliegen statt im Papier zu stecken. Sonst bleibt jeder Clip gleich.
import { type AnimationClip, AnimationMixer, Matrix4, Quaternion, QuaternionKeyframeTrack, type Vector3 } from "three";
import { v3 } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { pageTop } from "./book.ts";

const ARM = "forearm_r", /** So tief darf eine Kuppe ins Papier drücken */ PRESS = 0.0008, /** Was tiefer liegt, ist unter dem Buch */ UNDER = 0.03, /** Weich heben und senken, in Sekunden */ EASE = 0.12;
type Rig = Pick<Source, "bones" | "inverses" | "root">;

/** Wie tief die Finger der rechten Hand im Papier stecken, in Metern. Dazu, wohin die Seite zeigt. Weltlagen müssen aktuell sein. */
export function createPress({ bones, inverses }: Rig, hand: SourcePart, every = 3): () => { depth: number; out: Vector3 } {
  const at = (name: string) => bones.findIndex((b) => b.name === name), book = at("prop_l"), right = new Set(bones.flatMap((b, i) => (/_r(_\d)?$/.test(b.name) ? [i] : []))), v = v3(0, 0, 0), p = v3(0, 0, 0);
  const points = Array.from({ length: hand.position.length / 3 }, (_, i) => i).filter((i) => i % every === 0 && right.has(hand.joint[i * 4]!));
  return () => {
    const page = new Matrix4().multiplyMatrices(bones[book]!.matrixWorld, inverses[book]!), back = page.clone().invert(), place = bones.map((b, i) => back.clone().multiply(b.matrixWorld).multiply(inverses[i]!));
    let depth = 0;
    for (const i of points) {
      p.set(0, 0, 0);
      for (let k = 0; k < 4; k++) { const w = hand.weight[i * 4 + k]!; if (w) p.addScaledVector(v.fromArray(hand.position, i * 3).applyMatrix4(place[hand.joint[i * 4 + k]!]!), w); }
      const deep = (pageTop(p.x, p.y) ?? -1) - p.z;
      if (deep < UNDER) depth = Math.max(depth, deep);
    }
    return { depth, out: v3(0, 0, 1).transformDirection(page) };
  };
}

/** Größter Wert in der Nähe, danach geglättet. Schleifen laufen über die Naht. */
function eased(times: ArrayLike<number>, values: readonly number[], loop: boolean): number[] {
  const last = times.length - 1, span = times[last]!, n = loop ? last : last + 1, near = (i: number, visit: (value: number, share: number) => void, from: readonly number[]) => {
    for (let k = 0; k < n; k++) { const raw = Math.abs(times[k]! - times[i]!), d = loop ? Math.min(raw, span - raw) : raw; if (d < EASE) visit(from[k]!, 1 + Math.cos((Math.PI * d) / EASE)); }
  };
  const top = values.map((_, i) => { let m = 0; near(i, (x) => { m = Math.max(m, x); }, values); return m; });
  return top.map((_, i) => { let sum = 0, all = 0; near(i, (x, w) => { sum += x * w; all += w; }, top); return sum / all; });
}

/** Alle Clips, in denen die Hand ins Papier sänke, mit gehobenem Unterarm */
export function withReadingHand(source: Source, hand: SourcePart, loops: ReadonlySet<string>): Source {
  const { root, bones } = source, arm = bones.find((b) => b.name === ARM)!, wrist = bones.find((b) => b.name === "middle_r_1")!, press = createPress(source, hand), mixer = new AnimationMixer(root);
  const lifted = (clip: AnimationClip): AnimationClip => {
    const track = clip.tracks.find((t) => t.name === `${ARM}.quaternion`);
    if (!track) return clip;
    mixer.clipAction(clip).play();
    // Je Schlüssel: Achse im Bezug des Oberarms und Winkel. Zwei Schritte, weil der Hebel sich mit dem Winkel ändert.
    const found = Array.from(track.times, (t) => {
      mixer.setTime(Math.min(t, clip.duration - 1e-4)); root.updateWorldMatrix(true, true);
      const own = arm.quaternion.clone(), turnOf = (axis: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axis, angle).multiply(own), { depth, out } = press();
      const way = wrist.getWorldPosition(v3(0, 0, 0)).sub(arm.getWorldPosition(v3(0, 0, 0))), axis = way.clone().cross(out).normalize().applyQuaternion(arm.parent!.getWorldQuaternion(new Quaternion()).invert()), reach = way.addScaledVector(out, -way.dot(out)).length();
      let angle = 0;
      for (let left = depth, k = 0; k < 4 && left > PRESS; k++) { angle += (left - PRESS / 2) / reach; arm.quaternion.copy(turnOf(axis, angle)); arm.updateWorldMatrix(false, true); left = press().depth; }
      arm.quaternion.copy(own);
      return { axis, angle };
    });
    mixer.stopAllAction(); mixer.uncacheClip(clip);
    const angles = eased(track.times, found.map((f) => f.angle), loops.has(clip.name));
    if (Math.max(...angles) === 0) return clip;
    const values = found.flatMap(({ axis }, i) => new Quaternion().setFromAxisAngle(axis, angles[i]!).multiply(new Quaternion().fromArray(track.values, i * 4)).toArray()), next = clip.clone();
    next.userData = clip.userData;
    next.tracks = clip.tracks.map((t) => (t === track ? new QuaternionKeyframeTrack(t.name, t.times, values) : t));
    return next;
  };
  const clips = source.clips.map(lifted);
  root.updateWorldMatrix(true, true);
  return { ...source, clips };
}
