// Eine Requisite, die in der Hand liegt und im Boden steckt, durch die Faust nach oben schieben: entlang ihrer eigenen Achse, je
// Clip gleich weit. Arm, Hand und Haltung bleiben. Nur für Stiele (Besen, Stab), eingetragen in anpassung.json unter `props`.
import { AnimationClip, AnimationMixer, Quaternion, Vector3, VectorKeyframeTrack, type Bone } from "three";
import type { Changes } from "./delivery.ts";
import { fail, type Source } from "./read.ts";

const SAMPLES = 48;
export type Lift = { prop: string; clip: string; /** Meter entlang des Stiels */ by: number };

/** Punkte, die nur an dieser Requisite hängen, im Bezug ihres Gelenks. */
function pointsOn({ parts, bones, inverses }: Source, bone: Bone): Vector3[] {
  const id = bones.indexOf(bone);
  return [...parts.values()].flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => i).filter((i) => p.joint[i * 4] === id && p.weight[i * 4] > 0.99).map((i) => new Vector3().fromArray(p.position, i * 3).applyMatrix4(inverses[id])));
}

/** So weit muss die Requisite entlang ihrer Achse, damit sie in keinem Augenblick des Clips im Boden steckt. */
function neededIn(source: Source, clip: AnimationClip, bone: Bone, points: readonly Vector3[]): number {
  const mixer = new AnimationMixer(source.root), at = new Vector3(), up = new Vector3();
  let by = 0;
  mixer.clipAction(clip).play();
  for (let i = 0; i < SAMPLES; i++) {
    mixer.setTime((clip.duration * i) / SAMPLES); source.root.updateMatrixWorld(true);
    const low = points.reduce((m, p) => Math.min(m, at.copy(p).applyMatrix4(bone.matrixWorld).y), Infinity), steep = up.set(0, 1, 0).transformDirection(bone.matrixWorld).y;
    if (low < 0) { if (steep < 0.7) fail("figure.prop-lift", `${bone.name} liegt in „${clip.name}“ zu schräg zum Anheben`); by = Math.max(by, -low / steep); }
  }
  mixer.stopAllAction(); mixer.uncacheRoot(source.root);
  return by;
}

/** Derselbe Clip, die Requisite sitzt `by` Meter höher in der Faust. Alle anderen Spuren bleiben dieselben. */
export function raised(clip: AnimationClip, bone: Bone, by: number): AnimationClip {
  const place = clip.tracks.find((t) => t.name === `${bone.name}.position`), turn = clip.tracks.find((t) => t.name === `${bone.name}.quaternion`);
  if (!place || !turn || turn.values.some((v, i) => Math.abs(v - turn.values[i % 4]) > 1e-4)) return fail("figure.prop-lift", `${bone.name} dreht sich in „${clip.name}“ in der Hand oder hat keine Spur`);
  const step = new Vector3(0, by, 0).applyQuaternion(new Quaternion().fromArray(turn.values)).toArray(), next = new AnimationClip(clip.name, clip.duration, clip.tracks.map((t) => (t === place ? new VectorKeyframeTrack(t.name, [...t.times], [...t.values].map((v, i) => v + step[i % 3])) : t)));
  next.userData = clip.userData;
  return next;
}

export function liftProps(source: Source, { props = {} }: Pick<Changes, "props">): { source: Source; lifts: Lift[] } {
  const lifts: Lift[] = [];
  let { clips } = source;
  for (const [name, { max }] of Object.entries(props)) {
    const bone = source.bones.find((b) => b.name === name) ?? fail("figure.override-unused", `anpassung.json nennt die Requisite ${name}, das Gelenk gibt es nicht`), points = pointsOn(source, bone);
    if (!points.length) fail("figure.override-unused", `anpassung.json nennt die Requisite ${name}, daran hängt nichts`);
    clips = clips.map((clip) => {
      const by = neededIn(source, clip, bone, points);
      if (by === 0) return clip;
      if (by > max) fail("figure.prop-lift", `${name} müsste in „${clip.name}“ ${(by * 100).toFixed(1)} cm nach oben, erlaubt sind ${(max * 100).toFixed(1)}`);
      lifts.push({ prop: name, clip: clip.name, by });
      return raised(clip, bone, by);
    });
  }
  return { source: { ...source, clips }, lifts };
}
