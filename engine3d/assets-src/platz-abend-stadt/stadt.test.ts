import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, type BufferGeometry, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { volume, weld } from "../kit/solid.ts";
import asset from "./index.ts";
import { FOOT, HEAD, HEADS, QUARTERS, TOWN } from "./plan.ts";
import { type House, houses } from "./town.ts";

const all = houses(createKit("platz-abend-stadt").kit), boxOf = (g: BufferGeometry) => new Box3().setFromBufferAttribute(g.attributes.position as never);
/** Kanten, an denen nicht genau zwei Dreiecke mit gegenläufigem Umlauf hängen */
function openEdges(g: BufferGeometry): number {
  const { ids } = weld(g.attributes.position!.array), index = g.index!.array, seen = new Map<string, number>();
  for (let i = 0; i < index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) { const p = ids[index[i + a]!]!, q = ids[index[i + b]!]!, key = p < q ? `${p},${q}` : `${q},${p}`; seen.set(key, (seen.get(key) ?? 0) + (p < q ? 1 : 1e6)); }
  return [...seen.values()].filter((n) => n % 1e6 !== Math.floor(n / 1e6)).length;
}

test("FA-E-32: Jedes Haus der Ferne ist ein geschlossener Körper", () => {
  assert.ok(all.length > 90, `nur ${all.length} Häuser`);
  all.forEach(({ body, x }, i) => { assert.equal(openEdges(body), 0, `Haus ${i} bei x ${x.toFixed(1)} ist offen`); assert.ok(volume(body.attributes.position!.array, body.index!.array) > 0.1, `Haus ${i} ist umgestülpt`); });
});
test("FA-E-32: Jedes Haus der Ferne gehört zu genau einem Viertel, und alle vier sind bewohnt", () => {
  for (const { quarter, x } of all) assert.deepEqual(QUARTERS.flatMap(([from, to], i) => (x >= from && x < to ? [i] : [])), [quarter]);
  QUARTERS.forEach((_, i) => { const own = all.filter((h) => h.quarter === i); assert.ok(own.length > 12, `Viertel ${i + 1}: ${own.length} Häuser`); assert.ok(own.some((h) => h.panes.length), `Viertel ${i + 1} ist dunkel`); });
});
test("FA-E-32: Keine zwei Häuser durchdringen sich", () => {
  const spaces = all.map((h) => boxOf(h.body));
  spaces.forEach((a, i) => spaces.slice(i + 1).forEach((b, k) => assert.ok(!a.intersectsBox(b), `Haus ${i} und ${i + 1 + k} bei x ${a.min.x.toFixed(2)}, z ${a.min.z.toFixed(2)}`)));
});
test("FA-E-32: Jedes Haus steht unter dem Kraterrand, keins ragt über 6 m oder aus der Sicht der Kamera", () => {
  for (const { body } of all) { const { min, max } = boxOf(body); assert.ok(Math.abs(min.y - FOOT) < 1e-3, `Fuß bei ${min.y}`); assert.ok(max.y <= TOWN.tall, `${max.y} m hoch`); assert.ok(min.z > -46, "Die Kamera bei z 13,6 sieht 60 m weit"); }
});
test("FA-E-32: Hinter den Köpfen ragt kein Turm auf", () => {
  const over = ({ body }: House, x: number) => { const p = body.attributes.position!, v = new Vector3(); for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p as never, i).y > HEAD.chin && Math.abs(v.x - x) < HEAD.half) return true; return false; };
  for (const x of HEADS) assert.deepEqual(all.filter((h) => over(h, x)).map((h) => h.x), [], `über x ${x}`);
});
test("FA-E-32: Die Lichter hängen unter ihrem Viertel", async () => {
  const root = await asset.build(createKit(asset.id).kit) as Object3D;
  QUARTERS.forEach((_, i) => assert.equal(root.getObjectByName(`part:lichter-${i + 1}`)?.parent?.name, `part:viertel-${i + 1}`));
});
