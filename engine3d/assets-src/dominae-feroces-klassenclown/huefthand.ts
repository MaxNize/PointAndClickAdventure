// Dominaes Hand liegt an der Hüfte auf der Jacke. Sie ist weiter als im Entwurf und seine Finger sind voller, Daumen und kleiner Finger
// steckten deshalb ganz im Stoff. Der Unterarm rückt um wenige Grad ab, die Finger strecken sich, bis sie aufliegen. Berechnet wird das
// einmal in der Ruhe. Je weiter die Hand von der Hüfte weg ist, desto weniger davon gilt: Sonst bleibt jeder Clip gleich.
import { type AnimationClip, AnimationMixer, BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, type Object3D, Quaternion, QuaternionKeyframeTrack, Raycaster, type Vector3 } from "three";
import { smooth, v3 } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";

type Rig = Pick<Source, "bones" | "inverses" | "root">;
/** So tief drückt sich eine Kuppe in den Stoff */
const PRESS = 0.002, /** Bis hierhin gilt die Hand als an der Hüfte, ab da als frei, in Metern */ NEAR = 0.03, FREE = 0.16, /** So weit reicht die Hand */ AROUND = 0.17;
/** Was sich dreht und was danach aufliegen soll, von innen nach außen */
const TURNS = [["forearm_l", /^(hand|index|middle)_l/], ["ring_l_0", /^ring_l/], ["pinky_l_0", /^pinky_l/], ["pinky_l_1", /^pinky_l_[12]/], ["thumb_l_0", /^thumb_l/], ["thumb_l_1", /^thumb_l_[12]/]] as const;
type Depth = { depth: number; out: Vector3; at: Vector3 };

/** Wie tief Punkte der Hand unter dem Stoff liegen, waagrecht von der Körperachse aus gemessen. Weltlagen müssen aktuell sein. */
export function createSink({ bones, inverses }: Rig, hand: SourcePart, cloth: readonly SourcePart[], every = 5): (which: RegExp) => Depth {
  const spot = (name: string) => bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0)), material = new MeshBasicMaterial({ side: DoubleSide });
  const posed = ({ position, joint, weight }: SourcePart, points: readonly number[]) => {
    const place = bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, inverses[i]!)), v = v3(0, 0, 0);
    return points.map((i) => { const p = v3(0, 0, 0); for (let k = 0; k < 4; k++) { const w = weight[i * 4 + k]!; if (w) p.addScaledVector(v.fromArray(position, i * 3).applyMatrix4(place[joint[i * 4 + k]!]!), w); } return p; });
  };
  const all = (part: SourcePart) => Array.from({ length: part.position.length / 3 }, (_, i) => i);
  return (which) => {
    // Nur der Stoff um die Hand herum, der Rest kostet nur Zeit
    const wrist = spot("hand_l"), meshes = cloth.map((part) => {
      const points = posed(part, all(part)), near = points.map((p) => p.distanceTo(wrist) < AROUND), shape = new BufferGeometry();
      shape.setAttribute("position", new BufferAttribute(new Float32Array(points.flatMap((p) => p.toArray())), 3));
      shape.setIndex([...part.index].filter((_, i, list) => near[list[i - (i % 3)]!]));
      return new Mesh(shape, material);
    });
    const low = spot("thigh_l").lerp(spot("thigh_r"), 0.5), high = spot("chest"), ray = new Raycaster(), found: Depth = { depth: 0, out: v3(1, 0, 0), at: v3(0, 0, 0) };
    for (const p of posed(hand, all(hand).filter((i) => i % every === 0 && which.test(bones[hand.joint[i * 4]!]!.name)))) {
      const out = p.clone().sub(low.clone().lerp(high, (p.y - low.y) / (high.y - low.y)).setY(p.y)).normalize();
      ray.set(p, out);
      const deep = Math.max(0, ...ray.intersectObjects(meshes).map((h) => h.distance).filter((d) => d < 0.06));
      if (deep > found.depth) Object.assign(found, { depth: deep, out, at: p });
    }
    return found;
  };
}

/** Drehungen in der Ruhe, jede im Raum des übergeordneten Knochens */
function solve({ bones, root }: Rig, sink: (which: RegExp) => Depth): Map<string, Quaternion> {
  const turns = new Map<string, Quaternion>();
  for (const [name, which] of TURNS) {
    const bone = bones.find((b) => b.name === name)!, turn = new Quaternion();
    for (let k = 0; k < 8; k++) {
      const { depth, out, at } = sink(which);
      if (depth < PRESS) break;
      const way = at.clone().sub(bone.getWorldPosition(v3(0, 0, 0))), axis = way.clone().cross(out).normalize().applyQuaternion(bone.parent!.getWorldQuaternion(new Quaternion()).invert()), reach = Math.max(0.01, way.addScaledVector(out, -way.dot(out)).length());
      const step = new Quaternion().setFromAxisAngle(axis, Math.min(0.25, (depth - PRESS / 2) / reach));
      bone.quaternion.premultiply(step); turn.premultiply(step); root.updateWorldMatrix(true, true);
    }
    turns.set(name, turn);
  }
  return turns;
}

/** Alle Clips, in denen die linke Hand an der Hüfte liegt, mit aufliegenden Fingern */
export function withHipHand(source: Source, hand: SourcePart, cloth: readonly SourcePart[]): Source & { turns: ReadonlyMap<string, Quaternion> } {
  const { root, bones } = source, mixer = new AnimationMixer(root), find = (name: string): Object3D => bones.find((b) => b.name === name)!, wrist = find("hand_l"), body = find("spine");
  const pose = (clip: AnimationClip, t: number) => { mixer.clipAction(clip).play(); mixer.setTime(Math.min(t, clip.duration - 1e-4)); root.updateWorldMatrix(true, true); }, stop = (clip: AnimationClip) => { mixer.stopAllAction(); mixer.uncacheClip(clip); }, place = () => body.worldToLocal(wrist.getWorldPosition(v3(0, 0, 0)));
  const idle = source.clips.find((c) => c.name === "idle")!;
  pose(idle, 0);
  const home = place(), before = new Map(TURNS.map(([name]) => [name, find(name).quaternion.clone()])), turns = solve(source, createSink(source, hand, cloth));
  for (const [name, q] of before) find(name).quaternion.copy(q);
  stop(idle);
  const clips = source.clips.map((clip) => {
    const share = (t: number) => { pose(clip, t); return 1 - smooth(NEAR, FREE, place().distanceTo(home)); }, next = clip.clone();
    const known = new Map<number, number>(), shareAt = (t: number) => known.get(t) ?? known.set(t, share(t)).get(t)!;
    next.tracks = clip.tracks.map((track) => {
      const turn = turns.get(track.name.replace(".quaternion", ""));
      if (!turn || !track.name.endsWith(".quaternion")) return track;
      const values = Array.from(track.times).flatMap((t, i) => new Quaternion().slerp(turn, shareAt(t)).multiply(new Quaternion().fromArray(track.values, i * 4)).toArray());
      return Math.max(...Array.from(track.times, shareAt)) === 0 ? track : new QuaternionKeyframeTrack(track.name, track.times, values);
    });
    next.userData = clip.userData;
    stop(clip);
    return next;
  });
  root.updateWorldMatrix(true, true);
  return { ...source, clips, turns };
}
