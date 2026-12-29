// Dominaes Hände (FA-E-35): Die linke liegt an der Hüfte auf der Jacke statt im Stoff, beim Jubeln bleiben beide neben dem Haar.
// Gemessen an der gebauten Figur, ohne Browser.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationMixer, Quaternion, type AnimationClip, type Vector3 } from "three";
import { SIDES } from "../kit/figur/limbs.ts";
import { v3 } from "../kit/figur/shape.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { createSink, withHipHand } from "./huefthand.ts";
import { withFreeHands } from "./jubelarme.ts";
import { freshParts } from "./parts.ts";

const { delivery, changes } = readAdopted("dominae-feroces-klassenclown", new URL("./", import.meta.url)), { source } = await planFigure(delivery, changes), { root, bones, inverses } = source;
const parts = freshParts(source), hand = parts.get("haut")!, cloth = [parts.get("jacke")!, parts.get("flicken2")!], after = withHipHand(withFreeHands(source), hand, cloth), clipOf = (clips: readonly AnimationClip[], name: string) => clips.find((c) => c.name === name)!;
const mm = (v: number) => (v * 1000).toFixed(1), degrees = (a: Quaternion, b: Quaternion) => (a.angleTo(b) * 180) / Math.PI, key = (values: ArrayLike<number>, i: number) => new Quaternion().fromArray(values, i * 4);

/** Größter Wert über `count` Stellen des Clips */
function most(clip: AnimationClip, count: number, measure: () => number): number {
  const mixer = new AnimationMixer(root); let top = -Infinity;
  mixer.clipAction(clip).play();
  for (let k = 0; k < count; k++) { mixer.setTime((clip.duration * (k + 0.5)) / count); root.updateWorldMatrix(true, true); top = Math.max(top, measure()); }
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  return top;
}
const sink = createSink(source, hand, cloth, 23), sunk = () => sink(/^(hand|index|middle|ring|pinky|thumb)_l/).depth;

const hair = parts.get("haar")!, head = bones.findIndex((b) => b.name === "head"), FINGERS = ["index", "middle", "ring", "pinky", "thumb"];
/** Wie tief eine Haarspitze in einem Finger oder Handteller steckt. Finger als Rohre, unter null: so weit daneben */
function speared(): number {
  const at = (name: string) => bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0)), place = bones[head]!.matrixWorld.clone().multiply(inverses[head]!), points = Array.from({ length: hair.position.length / 3 }, (_, i) => v3(0, 0, 0).fromArray(hair.position, i * 3).applyMatrix4(place));
  let deep = -Infinity;
  for (const s of SIDES) {
    const middle = at(`middle_${s}_0`), tubes: (readonly [Vector3, Vector3, number])[] = [[at(`hand_${s}`), middle, 0.016], ...FINGERS.flatMap((f) => [[at(`${f}_${s}_0`), at(`${f}_${s}_1`), 0.0075], [at(`${f}_${s}_1`), at(`${f}_${s}_2`), 0.006]] as const)];
    for (const p of points.filter((q) => q.distanceTo(middle) < 0.09)) for (const [a, b, r] of tubes) { const way = b.clone().sub(a), k = Math.max(0, Math.min(1, p.clone().sub(a).dot(way) / way.lengthSq())); deep = Math.max(deep, r - p.distanceTo(a.clone().addScaledVector(way, k))); }
  }
  return deep;
}

test("FA-E-35: In keinem Clip stecken Dominaes Finger tiefer als 3 mm in der Jacke", () => {
  for (const clip of after.clips) { const depth = most(clip, 6, sunk); assert.ok(depth < 0.003, `„${clip.name}“: ${mm(depth)} mm`); }
});

test("FA-E-35: Gegenprobe, ohne die Korrektur stecken Dominaes Finger im Stand im Stoff", () => {
  const depth = most(clipOf(source.clips, "idle"), 1, sunk);
  assert.ok(depth > 0.015, `nur ${mm(depth)} mm`);
});

test("FA-E-35: Beim Jubeln steckt keine Haarspitze in Dominaes Händen, in der Lieferung schon", () => {
  const now = most(clipOf(after.clips, "jubeln"), 54, speared), before = most(clipOf(source.clips, "jubeln"), 54, speared);
  assert.ok(now < 0.003, `${mm(now)} mm`);
  assert.ok(before > 0.005, `Gegenprobe: nur ${mm(before)} mm`);
});

test("FA-E-35: Dominaes Unterarme drehen sich wenig und weich, alle anderen Spuren bleiben die der Lieferung", () => {
  const LIMIT: Readonly<Record<string, number>> = { forearm_l: 12, forearm_r: 8, ring_l_0: 5, pinky_l_0: 10, pinky_l_1: 5, thumb_l_0: 26, thumb_l_1: 5 };
  after.clips.forEach((clip, c) => clip.tracks.forEach((track, k) => {
    const old = source.clips[c]!.tracks[k]!, limit = LIMIT[track.name.replace(".quaternion", "")], label = `„${clip.name}“, ${track.name}`, /* Finger dürfen schneller, sie lösen sich mit der Hand von der Hüfte */ fast = track.name.startsWith("forearm") ? 120 : 300;
    if (track === old) return;
    assert.ok(limit, `${label} ist verändert`);
    const turn = Array.from(track.times, (_, i) => degrees(key(track.values, i), key(old.values, i)));
    assert.ok(Math.max(...turn) < limit, `${label}: ${Math.max(...turn).toFixed(1)}°`);
    turn.forEach((a, i) => { if (i) { const speed = Math.abs(a - turn[i - 1]!) / (track.times[i]! - track.times[i - 1]!); assert.ok(speed < fast, `${label} bei ${track.times[i]!.toFixed(2)} s: ${speed.toFixed(0)}° je Sekunde`); } });
  }));
  assert.ok(clipOf(after.clips, "walk").tracks.every((t, k) => t === clipOf(source.clips, "walk").tracks[k]), "Der Gang bleibt genau, wie er ist");
});
