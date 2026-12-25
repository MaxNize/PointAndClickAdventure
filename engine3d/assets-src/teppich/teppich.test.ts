import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3, type Mesh } from "three";
import { openBook } from "../bett-rechts/things.ts";
import { createKit } from "../kit/index.ts";
import rug from "./index.ts";

/** Kleinste Höhe der Normalen: Zeigt eine Fläche nach unten, sieht man durch sie hindurch */
const lowest = (g: Mesh["geometry"]) => {
  const n = g.attributes.normal, at = new Vector3();
  assert.ok(n);
  return Math.min(...Array.from({ length: n.count }, (_, i) => at.fromBufferAttribute(n, i).y));
};

test("FA-E-33: Der Teppich zeigt seine Oberseite und liegt flach genug, dass niemand darin versinkt", async () => {
  const root = await rug.build(createKit("teppich").kit), wool = root.children.find((o) => (o as Mesh).isMesh && ((o as Mesh).material as { name: string }).name.endsWith("samt")) as Mesh;
  assert.ok(lowest(wool.geometry) > 0);
  const p = wool.geometry.attributes.position;
  assert.ok(p);
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - 1.22, p.getZ(i) - 0.54) > 0.2) assert.ok(p.getY(i) < 0.018, `${p.getY(i)}`);
});

test("FA-E-33: Die Zeilen in Reginas Buch liegen auf beiden Seiten obenauf", () => {
  assert.ok(lowest(openBook(createKit("bett-rechts").kit, { at: [0, 0, 0], turn: 0 }).ink) > 0);
});
