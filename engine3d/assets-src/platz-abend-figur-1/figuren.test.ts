// Die zwei festen Modelle am Abendplatz: Füße, Kopf und Blick wie bei ihrer Vorlage, nichts Leuchtendes, die rechte Hand des zweiten liegt vorn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, Vector3 } from "three";
import { type Still, stillPose } from "../kit/import/freeze.ts";
import type { Source } from "../kit/import/read.ts";
import * as second from "../platz-abend-figur-2/figur.ts";
import * as first from "./figur.ts";

const one = await first.template(), two = await second.template();
/** Lage aller Gelenke in einer Haltung, Meter ab den Füßen */
function joints(source: Source, still: Still): Map<string, Matrix4> {
  const pose = stillPose(source, still);
  return new Map(source.bones.map((b, i) => [b.name, new Matrix4().fromArray(pose, i * 16).multiply(source.inverses[i]!.clone().invert())]));
}
const place = (all: Map<string, Matrix4>, name: string) => new Vector3().setFromMatrixPosition(all.get(name)!);
const angle = (a: Matrix4, b: Matrix4) => (new Vector3().setFromMatrixColumn(a, 2).angleTo(new Vector3().setFromMatrixColumn(b, 2)) * 180) / Math.PI;

test("FA-E-32: Füße und Kopf der festen Modelle am Abendplatz bleiben, wo sie bei der stehenden Figur sind", () => {
  for (const [source, { clip, at, turn }] of [[one, first.STILL], [two, second.STILL]] as const) {
    const is = joints(source, { clip, at, turn }), was = joints(source, { clip, at });
    for (const [name, most] of [["foot_l", 0.001], ["foot_r", 0.001], ["head", 0.006]] as const) assert.ok(place(is, name).distanceTo(place(was, name)) < most, `${name} ist verschoben`);
    const turned = angle(is.get("head")!, was.get("head")!);
    // Höchstens der Blick, den auch die Figur hat (`look` in ihren Angaben)
    assert.ok(turned < 12, `Kopf um ${turned.toFixed(1)} Grad gedreht`);
  }
});
test("FA-E-32: die Hand des zweiten festen Modells am Abendplatz ist nach vorn gestreckt, die andere hängt", () => {
  const all = joints(two, second.STILL), palm = place(all, "middle_r_0"), other = place(all, "hand_l");
  assert.ok(palm.z > 0.36 && palm.y > 0.9 && palm.y < 1.15, `Hand bei ${palm.toArray().map((v) => v.toFixed(2)).join("/")}`);
  assert.ok(other.y < 0.95 && Math.abs(other.z) < 0.1, "die andere Hand hängt nicht");
});
test("FA-E-32: die festen Modelle am Abendplatz haben keine Iris und kein Leuchten, sonst fehlt kein Teil der Figur", () => {
  const lost = (source: Source, casts: typeof first.CASTS) => [...source.parts.keys()].filter((name) => !casts.some(([part]) => part === name)).sort();
  assert.deepEqual(lost(one, first.CASTS), ["augenlicht", "brillenglas", "glanz", "iris"]);
  assert.deepEqual(lost(two, second.CASTS), []);
});
