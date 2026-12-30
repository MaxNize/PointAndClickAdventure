// Bettzeug und Vorhänge: Flächen ohne Rückseite müssen zur Kamera zeigen, sonst sind sie im Spiel schwarz oder fehlen.
import assert from "node:assert/strict";
import test from "node:test";
import type { BufferGeometry } from "three";
import { createKit } from "../kit/index.ts";
import { drawn } from "../krankenfluegel-vorhaenge/drawn.ts";
import { bundle } from "../krankenfluegel-vorhaenge/open.ts";
import { bodyAt, cover, pillow, TOP } from "./bedding.ts";
import { sleeperHead } from "./sleeper.ts";

const { kit } = createKit("bettzeug-test");
/** Mittel der Normalen über alle Ecken, für die `where` gilt */
function facing(g: BufferGeometry, axis: 1 | 2, where: (x: number, y: number) => boolean = () => true): number {
  const { position: p, normal: n } = g.attributes, picked = Array.from({ length: p.count }, (_, i) => i).filter((i) => where(p.getX(i), p.getY(i)));
  return picked.reduce((sum, i) => sum + n.getComponent(i, axis), 0) / picked.length;
}

test("FA-E-32 Die Decken zeigen nach oben, auch über einem Schläfer", () => {
  const spec = { from: -0.6, to: 0.88, hang: 0.24, lift: 0.02, seed: 3 };
  for (const g of [cover(kit, spec), cover(kit, { ...spec, sleeper: { side: 1, seed: 1 } })]) assert.ok(facing(g, 1, (x) => Math.abs(x) < 0.3) > 0.6);
});

test("FA-E-32 Vorhänge zeigen in den Raum, offen wie zugezogen, links wie rechts", () => {
  for (const s of [-1, 1] as const) assert.ok(facing(bundle(kit, 1.6, s, 1), 2) > 0.1, `offene Bahn ${s}`);
  for (const g of drawn(kit)) assert.ok(facing(g, 2) > 0.3, "zugezogene Bahn");
});

test("FA-E-32 Wer liegt, bleibt unter dem Fußgitter und mitten im Bett", () => {
  for (const side of [-1, 0, 1] as const) for (let z = -0.6; z < 0.9; z += 0.05) {
    assert.ok(TOP + bodyAt({ side, seed: 2 }, 0, z) < 0.85);
    assert.ok(bodyAt({ side, seed: 2 }, 0.44, z) < 0.12, "der Hügel reicht bis zur Kante");
  }
});

test("FA-E-32 Der Kopf liegt auf dem Kissen: er schwebt nicht, ragt nicht zur Wand hinaus und schaut über die Decke", () => {
  for (const side of [-1, 0, 1] as const) {
    const box = (g: BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; }, head = box(kit.merge(sleeperHead(kit, { side, seed: 3 }))), rest = box(pillow(kit, 3, true));
    assert.ok(head.min.y < rest.max.y - 0.02 && head.min.y > TOP, "Kopf und Kissen berühren sich nicht");
    assert.ok(head.max.y > TOP + bodyAt({ side, seed: 3 }, 0, -0.42) + 0.066, "die Schulter verdeckt den Kopf ganz");
    assert.ok(head.min.z > rest.min.z && Math.abs(head.min.x + head.max.x) / 2 < 0.12);
  }
});
