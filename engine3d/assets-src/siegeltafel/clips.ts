// Ein Siegel rastet ein: Es fliegt von unten aus dem Raum heran, schwebt einen Moment vor der Mulde und schnappt hinein.
// Der Federring gibt nach und schwingt aus. Je Saal ein eigener Clip, denn jedes Siegel kommt zu seiner Zeit.
import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack } from "three";
import { CLICK, HALLS } from "./plan.ts";

const RAD = Math.PI / 180, smooth = (u: number) => u * u * (3 - 2 * u);
/** Abstand zur Ruhelage zur Zeit `t`: Ort in Metern, Kippung und Drehung in Grad. */
function flight(t: number): { y: number; z: number; rx: number; rz: number } {
  const { hover, snap, hit, duration } = CLICK;
  if (t <= hover) { const k = 1 - smooth(t / hover); return { y: -1.15 * k * k, z: 0.12 + 1.6 * k, rx: -38 * k, rz: 11 + 190 * k }; }
  if (t <= snap) { const k = (t - hover) / (snap - hover); return { y: 0, z: 0.12 + 0.015 * k, rx: 0, rz: 11 - 3 * k }; }
  if (t <= hit) { const k = ((t - snap) / (hit - snap)) ** 2; return { y: 0, z: 0.135 - 0.139 * k, rx: 0, rz: 8 - 8 * k }; }
  const k = (t - hit) / (duration - hit), swing = Math.exp(-4.2 * k) * (1 - k);
  return { y: 0, z: -0.004 * swing * Math.cos(k * 4 * Math.PI), rx: 0, rz: 0.8 * swing * Math.sin(k * 4 * Math.PI) };
}

export function clickClips(): AnimationClip[] {
  const { hover, snap, hit, duration } = CLICK, between = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / n);
  const times = [...between(0, hover, 12), ...between(hover, snap, 2), ...between(snap, hit, 4), ...between(hit, duration, 16), duration], poses = times.map(flight);
  const push = times.map((t) => (t <= hit ? 0 : flight(t).z * 0.9));
  return HALLS.map((hall) => new AnimationClip(`einrasten-${hall}`, duration, [
    new VectorKeyframeTrack(`lauf-${hall}.position`, times, poses.flatMap((p) => [0, p.y, p.z])),
    new QuaternionKeyframeTrack(`lauf-${hall}.quaternion`, times, poses.flatMap((p) => new Quaternion().setFromEuler(new Euler(p.rx * RAD, 0, p.rz * RAD)).toArray())),
    new VectorKeyframeTrack(`feder-${hall}.position`, times, push.flatMap((z) => [0, 0, z])),
  ]));
}
