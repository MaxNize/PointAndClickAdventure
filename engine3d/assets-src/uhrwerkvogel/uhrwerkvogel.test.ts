// Uhrwerkvogel: Schleifen ohne Sprung, Räder im Eingriff, alles Bewegte vorhanden.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Quaternion, type AnimationClip } from "three";
import { createKit } from "../kit/index.ts";
import asset from "./index.ts";
import { MIDDLE, SMALL, SPRING_WHEEL, WORK } from "./layout.ts";

const { kit } = createKit("uhrwerkvogel"), root = await asset.build(kit), clips = asset.clips!(root, kit), clip = (name: string) => clips.find((c) => c.name === name)!;
/** Winkel zwischen erstem und letztem Bild einer Spur in Grad. */
const gap = (c: AnimationClip, node: string) => { const v = c.tracks.find((t) => t.name === `${node}.quaternion`)!.values, q = (i: number) => new Quaternion(v[i], v[i + 1], v[i + 2], v[i + 3]); return (q(0).angleTo(q(v.length - 4)) * 180) / Math.PI; };
/** Abstand zum nächsten Vielfachen von `step`. */
const off = (deg: number, step: number) => Math.abs(deg - Math.round(deg / step) * step);

test("FA-E-32: Uhrwerkvogel: Clips zucken und fliegen, jede Spur trifft ein Gelenk ohne Vorsilbe", () => {
  assert.deepEqual(clips.map((c) => [c.name, c.duration]), [["zucken", 4], ["fliegen", 1.6]]);
  for (const c of clips) for (const t of c.tracks) { const node = t.name.split(".")[0]; assert.ok(root.getObjectByName(node), node); assert.doesNotMatch(node, /[:./[\]]/); assert.ok(t.values.every(Number.isFinite)); }
});

test("FA-E-32: Uhrwerkvogel: Schleifen schließen, Räder stehen am Ende auf einer gleichen Speiche und einem gleichen Zahn", () => {
  const same: Record<string, number[]> = { "rad-feder": [360 / SPRING_WHEEL.teeth, 360 / WORK.spring.spokes], "rad-mitte": [360 / MIDDLE.teeth, 360 / WORK.middle.spokes], "rad-antrieb": [360 / SMALL.teeth, 360], schluessel: [180] };
  for (const c of clips) for (const { name } of c.tracks.filter((t) => t.name.endsWith(".quaternion"))) {
    const node = name.split(".")[0], g = gap(c, node);
    for (const step of same[node] ?? [360]) assert.ok(off(g, step) < 0.05, `${c.name}: ${node} springt um ${g} Grad, Raster ${step}`);
  }
});

test("FA-E-32: Uhrwerkvogel: zucken beginnt in der Ruhelage der GLB, dort setzt der Blick auf die Bank ein", () => {
  for (const t of clip("zucken").tracks.filter((k) => k.name.endsWith(".quaternion"))) {
    const node = root.getObjectByName(t.name.split(".")[0])!, first = new Quaternion(t.values[0], t.values[1], t.values[2], t.values[3]);
    assert.ok(first.angleTo(node.quaternion) < 2e-3, t.name);
  }
});

test("FA-E-32: Uhrwerkvogel: Übersetzung folgt den Zähnen, auch zwischen zwei Bildern dreht nichts mehr als 90 Grad", () => {
  assert.ok(Math.abs(WORK.middle.ratio + SPRING_WHEEL.teeth / SMALL.teeth) < 1e-9 && Math.abs(WORK.drive.ratio - (SPRING_WHEEL.teeth / SMALL.teeth) * (MIDDLE.teeth / SMALL.teeth)) < 1e-9);
  for (const c of clips) for (const t of c.tracks.filter((k) => k.name.endsWith(".quaternion"))) for (let i = 4; i < t.values.length; i += 4) {
    const v = t.values, a = new Quaternion(v[i - 4], v[i - 3], v[i - 2], v[i - 1]).angleTo(new Quaternion(v[i], v[i + 1], v[i + 2], v[i + 3]));
    assert.ok(a < Math.PI / 2, `${c.name}: ${t.name} dreht ${((a * 180) / Math.PI).toFixed(0)} Grad je Bild`);
  }
});
