// Lächelnde Augen an den beiden wirklichen Figuren: Form des Bogens, Lage vor dem Gesicht, Spuren aus den Lidspuren.
import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import { AnimationClip, Matrix4, Vector3, VectorKeyframeTrack, type Bone } from "three";
import { readAdopted } from "../import/delivery.ts";
import { planFigure } from "../import/figure.ts";
import type { Source, SourcePart } from "../import/read.ts";
import { withLamp } from "../../regina-aurum-zimmerpartnerin/loeschen.ts";
import { demoClips } from "../../vita/clips.ts";
import { readSource } from "../../vita/source.ts";
import { loadFigure } from "../../../tools/check/figure.ts";
import { LONG, longShut, smileAt, smileClips, withSmile } from "./smile.ts";

const { delivery, changes } = readAdopted("regina-aurum-zimmerpartnerin", new URL("../../regina-aurum-zimmerpartnerin/", import.meta.url));
const vita = await readSource(), regina = (await planFigure(delivery, changes, withLamp)).source;
const FIGURES = [["Vita", "vita", { ...vita, clips: demoClips(vita) } as unknown as Source, ["winken", "jubeln", "klatschen"]], ["Regina", "regina-aurum-zimmerpartnerin", regina, ["winken", "jubeln"]]] as const;
const made = FIGURES.map(([who, id, was, smiles]) => { const now = withSmile(was); return { who, id, was, now, smiles, clips: smileClips(now.clips, now, smiles) }; });
/** Clips, in denen ein Bogen entsteht: Nur dann sinkt die Tiefe des neuen Gelenks. */
const arcs = (clips: readonly AnimationClip[]) => clips.filter((c) => ["l", "r"].some((s) => { const { values } = c.tracks.find((t) => t.name === `smile_${s}.scale`)!; return values.some((v, i) => i % 3 === 2 && v < 0.5); })).map((c) => c.name).sort();

/** Stellt Auge und Bogen einer Figur so wie der Clip zu dieser Zeit. `game`: Im Spiel folgt das Auge dem neuen Gelenk (src/world/blink.ts). */
function pose({ bones }: Source, clip: AnimationClip, t: number, game = true): void {
  for (const side of ["l", "r"]) {
    const value = (name: string) => { const track = clip.tracks.find((k) => k.name === name)!; return [...(track as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant().evaluate(t) as unknown as number[]] as [number, number, number]; };
    const eye = bones.find((b) => b.name === `eye_${side}`)!, smile = bones.find((b) => b.name === `smile_${side}`)!;
    eye.scale.set(...value(`eye_${side}.scale`)); smile.scale.set(...value(`smile_${side}.scale`)); smile.position.set(...value(`smile_${side}.position`));
    if (game) eye.scale.set(1, smile.scale.y, 1);
  }
}
/** Lage aller Punkte des rechten Augenlichts */
function placed({ bones, inverses, root }: Source, { position, joint, weight }: SourcePart): Vector3[] {
  root.updateWorldMatrix(true, true);
  const matrices = bones.map((b: Bone, i) => new Matrix4().multiplyMatrices(b.matrixWorld, inverses[i]!)), out: Vector3[] = [];
  for (let i = 0; i < position.length / 3; i++) {
    if (position[i * 3]! < 0) continue;
    const at = new Vector3().fromArray(position, i * 3), sum = new Vector3();
    for (let k = 0; k < 4; k++) if (weight[i * 4 + k]!) sum.addScaledVector(at.clone().applyMatrix4(matrices[joint[i * 4 + k]!]!), weight[i * 4 + k]!);
    out.push(sum);
  }
  return out;
}
const span = (p: readonly Vector3[], k: "x" | "y") => { const v = p.map((q) => q[k]); return [Math.min(...v), Math.max(...v)] as const; };
const light = (s: Source) => s.parts.get("augenlicht")!;
/** Mitten und Dicken quer zum Bogen: Punkte liegen Spalte für Spalte, unten und oben */
const across = (p: readonly Vector3[]) => Array.from({ length: (p.length - 2) / 2 }, (_, i) => ({ low: p[1 + 2 * i]!, high: p[2 + 2 * i]! }));

test("FA-E-35: Offen ist die Augenscheibe dieselbe wie vorher", () => {
  for (const { who, was, now, clips } of made) {
    pose(now, clips.find((c) => c.name === "idle")!, 0);
    const before = placed(was, light(was)), after = placed(now, light(now));
    for (const k of ["x", "y"] as const) span(before, k).forEach((v, i) => assert.ok(Math.abs(v - span(after, k)[i]!) < 1e-4, `${who} ${k}: ${span(after, k)[i]} statt ${v}`));
    assert.ok(now.parts.get("augenlicht")!.index.length <= was.parts.get("augenlicht")!.index.length, "nicht mehr Dreiecke als bisher");
  }
});

test("FA-E-35: Beim Winken und Jubeln wird daraus ein schmaler Bogen, in der Mitte oben, an den Enden unten", () => {
  for (const { who, now, clips } of made) for (const name of ["winken", "jubeln"]) {
    pose(now, clips.find((c) => c.name === name)!, 1.6);
    const points = placed(now, light(now)), [left, right] = span(points, "x"), rows = across(points), thick = rows.map(({ low, high }) => low.distanceTo(high) * 1000), top = rows[Math.floor(rows.length / 2)]!;
    assert.ok(Math.abs((right - left) * 1000 - 19.6) < 0.5, `${who} ${name}: ${((right - left) * 1000).toFixed(1)} mm breit`);
    assert.ok(Math.max(...thick) < 3.2 && Math.max(...thick) > 2.2, `${who} ${name}: bis ${Math.max(...thick).toFixed(2)} mm dick`);
    assert.ok(top.high.y - points[0]!.y > 0.006 && top.high.y - points.at(-1)!.y > 0.006, `${who} ${name}: gewölbt nach oben`);
    for (const { low, high } of rows) assert.ok(high.y > low.y, `${who} ${name}: Die Fläche ist verdreht`);
  }
});

/** Tiefe des Gesichts an einer Stelle */
function faceAt({ position, index }: SourcePart, x: number, y: number): number {
  let z = -Infinity;
  for (let t = 0; t < index.length; t += 3) {
    const [p, q, r] = [0, 1, 2].map((k) => [0, 1, 2].map((c) => position[index[t + k]! * 3 + c]!)) as [number[], number[], number[]], area = (q[0]! - p[0]!) * (r[1]! - p[1]!) - (r[0]! - p[0]!) * (q[1]! - p[1]!);
    if (Math.abs(area) < 1e-12) continue;
    const v = ((x - p[0]!) * (r[1]! - p[1]!) - (r[0]! - p[0]!) * (y - p[1]!)) / area, w = ((q[0]! - p[0]!) * (y - p[1]!) - (x - p[0]!) * (q[1]! - p[1]!)) / area;
    if (v >= 0 && w >= 0 && v + w <= 1) z = Math.max(z, p[2]! + v * (q[2]! - p[2]!) + w * (r[2]! - p[2]!));
  }
  return z;
}
test("FA-E-35: Der Bogen liegt überall knapp vor dem Gesicht, auch auf halbem Weg", () => {
  for (const { who, now, clips } of made) for (const t of [0.95, 1.0, 1.6]) {
    pose(now, clips.find((c) => c.name === "winken")!, t);
    const gaps = placed(now, light(now)).map((p) => (p.z - faceAt(now.parts.get("gesicht")!, p.x, p.y)) * 1000);
    assert.ok(Math.min(...gaps) > 1 && Math.max(...gaps) < 6.5, `${who} bei ${t} s: ${Math.min(...gaps).toFixed(1)} bis ${Math.max(...gaps).toFixed(1)} mm`);
  }
});

test("FA-E-35: Beim gewöhnlichen Lidschlag blitzt kein Bogen auf, das neue Gelenk macht genau das Auge mit", () => {
  for (const { who, now, smiles, clips } of made) for (const clip of clips) {
    const at = (name: string) => clip.tracks.find((k) => k.name === name)!, eye = at("eye_r.scale"), shut = (smiles as readonly string[]).includes(clip.name) ? longShut({ times: eye.times, open: Array.from(eye.times, (_, i) => eye.values[i * 3 + 1]!) }) : [];
    for (let t = 0; t <= clip.duration; t += 1 / 60) {
      if (shut.some(([a, b]) => t > a - 0.06 && t < b + 0.15)) continue;
      pose(now, clip, t, false);
      const [open, smile] = ["eye_r", "smile_r"].map((n) => now.bones.find((b) => b.name === n)!) as [Bone, Bone];
      assert.ok(Math.abs(open.scale.y - smile.scale.y) < 1e-3 && Math.abs(smile.scale.x - 1) < 1e-6 && smile.position.distanceTo(open.position) < 1e-6, `${who} ${clip.name} bei ${t.toFixed(2)} s`);
    }
  }
});

test("FA-E-35: Nur in den genannten Clips wird aus langem Schließen ein Bogen, auch in der gebauten Figur: beim Löschen der Lampe und im Stand nicht", async () => {
  for (const { who, id, smiles, clips } of made) {
    assert.deepEqual(arcs(clips), [...smiles].sort(), who);
    assert.deepEqual(arcs((await loadFigure(fs.readFileSync(new URL(`../../../assets-out/${id}.glb`, import.meta.url)))).clips), [...smiles].sort(), `${who}, gebaut`);
  }
  const eyes = made[1]!.was.clips.find((c) => c.name === "lampe-loeschen")!.tracks.find((t) => t.name === "eye_l.scale")!;
  assert.equal(longShut({ times: eyes.times, open: Array.from(eyes.times, (_, i) => eyes.values[i * 3 + 1]!) }).length, 1, "Dort sind die Augen lange zu, sonst prüft der Test nichts");
});

test("FA-E-35: Ein durchgehend geschlossener Clip bleibt von Anfang bis Ende zu, auch am Anfang der Schleife", () => {
  const { now } = made[0]!, [clip] = smileClips([new AnimationClip("schlaf", 2, ["l", "r"].map((s) => new VectorKeyframeTrack(`eye_${s}.scale`, [0, 2], [1, 0, 1, 1, 0, 1])))], now, []);
  for (const s of ["l", "r"]) { const { values } = clip!.tracks.find((t) => t.name === `smile_${s}.scale`)!; assert.deepEqual([...values], [1, 0, 1, 1, 0, 1]); }
});

test("FA-E-35: Ein genannter Clip, den es nicht gibt oder in dem die Augen nie lange zu sind, bricht den Bau ab (figure.override-unused)", () => {
  for (const { now } of made) {
    assert.throws(() => smileClips(now.clips, now, ["winken", "wincken"]), /figure\.override-unused: .*keinen Clip „wincken“/);
    assert.throws(() => smileClips(now.clips, now, ["idle"]), /figure\.override-unused: .*„idle“ sind die Augen nie 0\.4 s lang zu/);
  }
});

test("FA-E-35: Der Übergang springt nicht: Kein Punkt läuft in einem Bild (1/60 s) weiter als 2 mm", () => {
  for (const { who, now, clips } of made) {
    const clip = clips.find((c) => c.name === "winken")!, shut = longShut({ times: [0, 1], open: [1, 1] });
    assert.equal(shut.length, 0);
    let last: Vector3[] | undefined, most = 0;
    for (let t = 0.8; t < 2.5; t += 1 / 60) { pose(now, clip, t); const next = placed(now, light(now)); if (last) most = Math.max(most, ...next.map((p, i) => p.distanceTo(last![i]!) * 1000)); last = next; }
    assert.ok(most > 0.5 && most < 2, `${who}: ${most.toFixed(2)} mm`);
  }
});

test("FA-E-35: Erst ab 0,4 s mit geschlossenen Augen lächelt eine Figur, und davor und danach ist sie ganz offen", () => {
  const lids = (long: number) => ({ times: [0, 1, 1.05, 1.05 + long, 1.1 + long, 3], open: [1, 1, 0, 0, 1, 1] });
  assert.deepEqual(longShut(lids(LONG - 0.05)), []);
  const shut = longShut(lids(1));
  assert.deepEqual(shut, [[1, 2.1]]);
  assert.deepEqual([0.9, 1.8, 2.4].map((t) => +smileAt(t, shut).toFixed(3)), [0, 1, 0]);
});

test("FA-E-35: Hängt die leuchtende Scheibe nicht an den Augen, bricht der Bau ab (figure.smile-light)", () => {
  for (const { was } of made) {
    const part = light(was), away = { ...part, joint: new Uint16Array(part.joint.length) };
    assert.throws(() => withSmile({ ...was, parts: new Map([...was.parts, ["augenlicht", away]]) }), /figure\.smile-light/);
  }
});
