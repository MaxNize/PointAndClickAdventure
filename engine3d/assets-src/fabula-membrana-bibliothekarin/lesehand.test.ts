// Fabulas rechte Hand liegt auf den Seiten ihres Buchs, statt im Papier zu stecken (FA-E-35). Gemessen an der gebauten Hand.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationMixer, Quaternion, type AnimationClip } from "three";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { createPress, withReadingHand } from "./lesehand.ts";
import { reshaped } from "./sculpt.ts";

const { delivery, changes } = readAdopted("fabula-membrana-bibliothekarin", new URL("./", import.meta.url)), { source } = await planFigure(delivery, changes);
const hand = reshaped(source).get("haut")!, press = createPress(source, hand, 2), after = withReadingHand(source, hand, new Set(["idle", "talk", "walk"])), mm = (v: number) => (v * 1000).toFixed(1);
/** Größte Tiefe im Papier, zwanzigmal je Sekunde */
function deepest(clip: AnimationClip): number {
  const mixer = new AnimationMixer(source.root); let most = 0;
  mixer.clipAction(clip).play();
  for (let t = 0; t < clip.duration; t += 1 / 20) { mixer.setTime(t); source.root.updateWorldMatrix(true, true); most = Math.max(most, press().depth); }
  mixer.stopAllAction(); mixer.uncacheRoot(source.root);
  return most;
}

test("FA-E-35: In keinem Clip sinken Fabulas Finger tiefer als 1,5 mm in die Seiten", () => {
  for (const clip of after.clips) { const depth = deepest(clip); assert.ok(depth < 0.0015, `„${clip.name}“: ${mm(depth)} mm`); }
});

test("FA-E-35: Gegenprobe, ohne den gehobenen Unterarm stecken die Finger beim Erzählen im Buch", () => {
  const depth = deepest(source.clips.find((c) => c.name === "geschichte-erzaehlen")!);
  assert.ok(depth > 0.01, `nur ${mm(depth)} mm`);
});

test("FA-E-35: Der Unterarm hebt sich höchstens 6 Grad, weich, und alle anderen Spuren bleiben die der Lieferung", () => {
  after.clips.forEach((clip, c) => clip.tracks.forEach((track, k) => {
    const before = source.clips[c]!.tracks[k]!;
    if (track.name !== "forearm_r.quaternion") { assert.equal(track, before); return; }
    const turn = Array.from(track.times, (_, i) => (new Quaternion().fromArray(track.values, i * 4).angleTo(new Quaternion().fromArray(before.values, i * 4)) * 180) / Math.PI);
    assert.ok(Math.max(...turn) < 6, `„${clip.name}“: ${Math.max(...turn).toFixed(1)}°`);
    turn.forEach((a, i) => { if (i) { const speed = Math.abs(a - turn[i - 1]!) / (track.times[i]! - track.times[i - 1]!); assert.ok(speed < 45, `„${clip.name}“ bei ${track.times[i]!.toFixed(2)} s: ${speed.toFixed(0)}° je Sekunde`); } });
  }));
});
