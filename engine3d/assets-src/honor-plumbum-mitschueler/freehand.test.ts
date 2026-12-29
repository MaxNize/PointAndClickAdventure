// Honors freie Hand hängt neben der Hose: In keinem Clip stecken Finger, Manschette oder Unterärmel im Tuch, und der Arm dreht sich dafür kaum.
import assert from "node:assert/strict";
import { test } from "node:test";
import { type AnimationClip, Quaternion } from "three";
import { withSmile } from "../kit/figur/smile.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { bend, poser } from "../kit/import/pose.ts";
import type { Source } from "../kit/import/read.ts";
import { withBooks } from "./carry.ts";
import { withFreeHand } from "./freehand.ts";
import { freshParts } from "./parts.ts";

const { delivery, changes } = readAdopted("honor-plumbum-mitschueler", new URL("./", import.meta.url));
const before = withBooks(withSmile((await planFigure(delivery, changes)).source)), after = withFreeHand(before), parts = freshParts(after), CLIPS = ["idle", "talk", "walk", "winken", "reach", "punkte-zaehlen"];
const ARM = /^(forearm|hand|thumb|index|middle|ring|pinky)_r/, CELL = 0.004, key = (y: number, z: number) => `${Math.round(y / CELL)},${Math.round(z / CELL)}`;

/** Wie tief Arm und Hand rechts in der Hose stecken, in Millimetern: waagrecht bis zu ihrer Außenseite in gleicher Höhe und Tiefe */
function sunk(source: Source, clip: string, at: number): number {
  const moved = poser(source)({ clip, at }), outside = new Map<string, number>(), hose = bend(parts.get("hose")!, moved);
  for (let i = 0; i < hose.length; i += 3) { const k = key(hose[i + 1]!, hose[i + 2]!); if (hose[i]! > 0.03) outside.set(k, Math.max(outside.get(k) ?? 0, hose[i]!)); }
  let deep = 0;
  for (const name of ["haut", "manschette", "aermel"]) {
    const part = parts.get(name)!, p = bend(part, moved);
    for (let v = 0; v < p.length / 3; v++) if (ARM.test(source.bones[part.joint[v * 4]!]!.name)) deep = Math.max(deep, (outside.get(key(p[v * 3 + 1]!, p[v * 3 + 2]!)) ?? -Infinity) - p[v * 3]!);
  }
  return deep * 1000;
}
const quaternion = (values: ArrayLike<number>, i: number) => new Quaternion().fromArray(values, i * 4).normalize();
const clipOf = (clips: readonly AnimationClip[], name: string) => clips.find((c) => c.name === name)!;

test("FA-E-35: In keinem Clip stecken Honors freie Hand, Manschette oder Unterärmel in der Hose", () => {
  for (const clip of CLIPS) for (let i = 0; i <= 8; i++) { const deep = sunk(after, clip, i / 8); assert.ok(deep < 0.5, `${clip} bei ${i}/8: ${deep.toFixed(1)} mm`); }
});

test("FA-E-35: Gegenprobe, ohne die Drehung stecken Honors Finger im Stand im Tuch", () => {
  const deep = sunk(before, "idle", 0);
  assert.ok(deep > 15, `nur ${deep.toFixed(1)} mm`);
});

test("FA-E-35: Honors rechter Arm dreht sich höchstens vier Grad, alle anderen Spuren und der Gang bleiben gleich", () => {
  after.clips.forEach((clip, c) => clip.tracks.forEach((track, k) => {
    const old = before.clips[c]!.tracks[k]!;
    if (track === old) return;
    assert.match(track.name, /^(upperarm|hand)_r\.quaternion$/, `${clip.name}: ${track.name}`);
    const turn = Array.from(track.times, (_, i) => (quaternion(track.values, i).angleTo(quaternion(old.values, i)) * 180) / Math.PI);
    assert.ok(Math.max(...turn) < 4.05, `${clip.name}, ${track.name}: ${Math.max(...turn).toFixed(1)}°`);
  }));
  assert.equal(clipOf(after.clips, "walk"), clipOf(before.clips, "walk"));
  assert.deepEqual(after.clips.map((c) => [c.name, c.duration]), before.clips.map((c) => [c.name, c.duration]));
});
