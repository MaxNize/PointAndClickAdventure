// Iuvares freie Hand hängt neben dem Kittel: In keinem Clip stecken Finger, Unterarm oder Umschlag in Tuch oder Hose, und der Arm dreht sich dafür kaum.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion } from "three";
import { withSmile } from "../kit/figur/smile.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { bend, poser } from "../kit/import/pose.ts";
import type { Source } from "../kit/import/read.ts";
import { withFreeHand } from "./freehand.ts";
import { freshParts } from "./parts.ts";
import { withPocketHand } from "./pockethand.ts";

const { delivery, changes } = readAdopted("iuvare-sal-professor-alchemie", new URL("./", import.meta.url));
const before = withPocketHand(withSmile((await planFigure(delivery, changes)).source)), after = withFreeHand(before), parts = freshParts(after), CLIPS = ["idle", "talk", "walk", "winken", "reach", "daumen-hoch"];
const ARM = /^(forearm|hand|thumb|index|middle|ring|pinky)_r/, CELL = 0.005, key = (y: number, z: number) => `${Math.round(y / CELL)},${Math.round(z / CELL)}`;

/** Kleinster Abstand von Arm und Hand zur Außenseite von Kittel, Tasche und Hose in gleicher Höhe und Tiefe, in Millimetern. Negativ: steckt darin */
function gap(source: Source, clip: string, at: number): number {
  const moved = poser(source)({ clip, at }), outside = new Map<string, number>();
  for (const name of ["mantel", "tasche", "hose"]) { const p = bend(parts.get(name)!, moved); for (let i = 0; i < p.length; i += 3) if (p[i]! > 0.03) { const k = key(p[i + 1]!, p[i + 2]!); outside.set(k, Math.max(outside.get(k) ?? 0, p[i]!)); } }
  let near = Infinity;
  for (const name of ["haut", "unterarm", "umschlag"]) {
    const part = parts.get(name)!, p = bend(part, moved);
    for (let v = 0; v < p.length / 3; v++) if (ARM.test(source.bones[part.joint[v * 4]!]!.name)) near = Math.min(near, p[v * 3]! - (outside.get(key(p[v * 3 + 1]!, p[v * 3 + 2]!)) ?? -Infinity));
  }
  return near * 1000;
}
const quaternion = (values: ArrayLike<number>, i: number) => new Quaternion().fromArray(values, i * 4).normalize();

test("FA-E-35: In keinem Clip berührt Iuvares freie Hand Kittel oder Hose", () => {
  for (const clip of CLIPS) for (let i = 0; i <= 8; i++) { const free = gap(after, clip, i / 8); assert.ok(free > 5, `${clip} bei ${i}/8: ${free.toFixed(1)} mm`); }
});

test("FA-E-35: Gegenprobe, ohne die Drehung stecken Iuvares Finger im Stand im Tuch", () => {
  const near = Math.min(...[0.3, 0.4].map((at) => gap(before, "idle", at)));
  assert.ok(near < -5, `nur ${near.toFixed(1)} mm`);
});

test("FA-E-35: Iuvares rechter Arm dreht sich höchstens drei Grad, alle anderen Spuren und die Längen bleiben gleich", () => {
  after.clips.forEach((clip, c) => clip.tracks.forEach((track, k) => {
    const old = before.clips[c]!.tracks[k]!;
    if (track === old) return;
    assert.match(track.name, /^(upperarm|hand)_r\.quaternion$/, `${clip.name}: ${track.name}`);
    const turn = Array.from(track.times, (_, i) => (quaternion(track.values, i).angleTo(quaternion(old.values, i)) * 180) / Math.PI);
    assert.ok(Math.max(...turn) < 3, `${clip.name}, ${track.name}: ${Math.max(...turn).toFixed(1)}°`);
  }));
  assert.deepEqual(after.clips.map((c) => [c.name, c.duration]), before.clips.map((c) => [c.name, c.duration]));
});
