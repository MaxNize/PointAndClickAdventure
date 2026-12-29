// Honors linke Hand trägt die Bücher: Die Finger greifen unter die Rücken, der Daumen liegt außen am Deckel. Im Entwurf hingen die Bücher neben der
// Hand. Einmal berechnet, gilt der Griff in jedem Clip, weil Finger und Bücher sich dort nicht bewegen. Die Hand dreht sich um einen festen Winkel mit.
import { type AnimationClip, Euler, type KeyframeTrack, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack } from "three";
import { FINGERS } from "../kit/import/poseStage.ts";
import type { Source } from "../kit/import/read.ts";
import { holdOf, turnsOf, type Hold } from "../kit/figur/grip.ts";
import { toBooks } from "./books.ts";

/** Drehung der Hand gegen den Entwurf, in Grad: Sie liegt fast in der Linie des Unterarms */
const WRIST = [0, 0, -12] as const, HAND = "hand_l", PROP = "prop_l";
/** Beugung der Finger im Raum der rechten Hand */
export const carryHold = (): Hold => holdOf(toBooks, { touch: { thumb: 1, index: 1, middle: 1, ring: 1, pinky: 1 }, start: { thumb: [4, 4, 6, 6, 0], index: [22, 62, 26, 2, 0], middle: [24, 64, 28, 0, 0], ring: [24, 64, 28, -1, 0], pinky: [22, 60, 26, -3, 0] } });
const held = (track: KeyframeTrack, value: readonly number[]): KeyframeTrack => { const values = Array.from(track.times).flatMap(() => [...value]); return track.name.endsWith(".quaternion") ? new QuaternionKeyframeTrack(track.name, track.times, values) : new VectorKeyframeTrack(track.name, track.times, values); };

export function withBooks(source: Source): Source {
  const rest = new Map(source.bones.map((b) => [b.name, b])), fixed = new Map<string, readonly number[]>(), hold = carryHold(), prop = rest.get(PROP)!, wrist = new Quaternion().setFromEuler(new Euler(...(WRIST.map((v) => (v * Math.PI) / 180) as [number, number, number])));
  // Die Bücher sind an ihrem Platz in der Hand gebaut: Ihr Gelenk bleibt in der Ruhe
  fixed.set(`${PROP}.quaternion`, prop.quaternion.toArray()); fixed.set(`${PROP}.position`, prop.position.toArray());
  for (const f of FINGERS) turnsOf(f, hold[f]).forEach((q, i) => fixed.set(`${f}_l_${i}.quaternion`, [q.x, -q.y, -q.z, q.w]));
  const turned = (track: KeyframeTrack): KeyframeTrack => { const q = new Quaternion(), values = Array.from(track.times).flatMap((_, i) => q.fromArray(track.values, i * 4).multiply(wrist).toArray()); return new QuaternionKeyframeTrack(track.name, track.times, values); };
  const change = (track: KeyframeTrack): KeyframeTrack => (track.name === `${HAND}.quaternion` ? turned(track) : fixed.has(track.name) ? held(track, fixed.get(track.name)!) : track);
  const clips = source.clips.map((clip): AnimationClip => { const next = clip.clone(); next.userData = clip.userData; next.tracks = clip.tracks.map(change); return next; });
  return { ...source, clips };
}
