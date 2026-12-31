// Honors Hand hält die Bücher wirklich: Die Finger liegen an, nichts steckt ineinander, und in keinem Clip stoßen die Bücher an Hose oder Weste.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, Vector3 } from "three";
import { reachOf } from "../kit/figur/grip.ts";
import { withSmile } from "../kit/figur/smile.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { poser } from "../kit/import/pose.ts";
import { FINGERS } from "../kit/import/poseStage.ts";
import { toBooks } from "./books.ts";
import { carryHold, withBooks } from "./carry.ts";
import { freshParts } from "./parts.ts";

const { delivery, changes } = readAdopted("honor-plumbum-mitschueler", new URL("./", import.meta.url));
const before = withSmile((await planFigure(delivery, changes)).source), source = withBooks(before), parts = freshParts(source), pose = poser(source);
const HAND = source.bones.findIndex((b) => b.name === "hand_l"), CLIPS = ["idle", "talk", "walk", "winken", "reach", "punkte-zaehlen"];

/** Kleinster Abstand der Teile vom Bücherstapel in Millimetern, innen negativ */
function nearest(names: readonly string[], clip: string, at: number): number {
  const moved = pose({ clip, at }), bind = new Matrix4().copy(source.inverses[HAND]!).invert(), toHand = new Matrix4().fromArray(Array.from(moved.subarray(HAND * 16, HAND * 16 + 16))).multiply(bind).invert();
  const p = new Vector3(), sum = new Vector3(), bone = new Matrix4();
  let low = Infinity;
  for (const name of names) {
    const { position, joint, weight } = parts.get(name)!;
    for (let i = 0; i < position.length / 3; i += 2) {
      sum.set(0, 0, 0);
      for (let k = 0; k < 4; k++) { const w = weight[i * 4 + k]!; if (w) sum.addScaledVector(p.fromArray(position, i * 3).applyMatrix4(bone.fromArray(Array.from(moved.subarray(joint[i * 4 + k]! * 16, joint[i * 4 + k]! * 16 + 16)))), w); }
      sum.applyMatrix4(toHand); sum.x *= -1; // `toBooks` rechnet im Raum der rechten Hand
      low = Math.min(low, toBooks(sum));
    }
  }
  return low * 1000;
}

test("FA-E-35: Honors Finger liegen an den Büchern an und stecken nicht darin", () => {
  const hold = carryHold();
  for (const f of FINGERS) {
    const gaps = reachOf(f, hold[f]).map(({ at, r }) => (toBooks(at) - r) * 1000);
    assert.ok(Math.min(...gaps) > -0.8, `${f} steckt ${-Math.min(...gaps)} mm im Buch`);
    assert.ok(Math.min(...gaps.slice(4)) < 1, `${f} bleibt ${Math.min(...gaps.slice(4))} mm davor`);
  }
});

test("FA-E-35: Der Griff ändert nur Hand, Finger und Bücher, kein Clip wird länger oder kürzer", () => {
  assert.deepEqual(source.clips.map((c) => [c.name, c.duration]), before.clips.map((c) => [c.name, c.duration]));
  source.clips.forEach((clip, i) => clip.tracks.forEach((track, k) => { if (!/^(hand|prop|thumb|index|middle|ring|pinky)_l/.test(track.name)) assert.deepEqual(track.values, before.clips[i]!.tracks[k]!.values, `${clip.name} ${track.name}`); }));
});

test("FA-E-35: In keinem Clip stoßen die Bücher an Hose, Weste, Gürtel oder Ärmel", () => {
  for (const clip of CLIPS) for (let i = 0; i <= 8; i++) {
    const body = nearest(["hose", "weste", "leder"], clip, i / 8), sleeve = nearest(["aermel", "manschette"], clip, i / 8);
    assert.ok(body > 10, `${clip} bei ${i}/8: ${body.toFixed(1)} mm bis zu Hose, Weste oder Gürtel`);
    assert.ok(sleeve > 0.8, `${clip} bei ${i}/8: ${sleeve.toFixed(1)} mm bis zum Ärmel`);
  }
});
