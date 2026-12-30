// Gewölbe und Kalk: Beide Formen schließen am Kämpfer, zeigen nach innen, und schadhafte Stellen lassen kein Loch in der Wand.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3, type BufferGeometry } from "three";
import { createKit } from "./index.ts";
import { cladding, flakes, KALK } from "./kalk.ts";
import { ceilingAt, vault, type Vault } from "./vault.ts";

const { kit } = createKit("vault-test"), BARREL: Vault = { w: 8, d: 9, spring: 2.2, rise: 1.2 }, CROSS: Vault = { ...BARREL, w: 9, d: 8, spring: 1.9, rise: 1.5, cross: true };
const triangles = (g: BufferGeometry): [Vector3, Vector3, Vector3][] => { const p = g.attributes.position, i = g.index!.array; return Array.from({ length: i.length / 3 }, (_, t) => [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(p, i[t * 3 + k]!)) as [Vector3, Vector3, Vector3]); };

test("FA-E-32 Tonne und Kreuzgewölbe zeigen nach unten und liegen auf ihrer Unterkante", () => {
  for (const v of [BARREL, CROSS]) for (const [a, b, c] of triangles(vault(v))) {
    const n = b.clone().sub(a).cross(c.clone().sub(a)), m = a.clone().add(b).add(c).divideScalar(3);
    if (n.length() < 1e-7) continue;
    assert.ok(n.normalize().y < 0.02 && new Vector3(v.w / 2, v.spring, v.cross ? v.d / 2 : m.z).sub(m).dot(n) > -0.02, `Fläche bei ${m.toArray().map((x) => x.toFixed(2)).join(" / ")} zeigt nach außen`);
    for (const p of [a, b, c]) assert.ok(Math.abs(p.y - ceilingAt(v, p.x, p.z)) < 1e-4);
  }
});
test("FA-E-32 Das Kreuzgewölbe ist an allen vier Seiten offen, die Tonne nur an den Stirnseiten", () => {
  const top = (v: Vault) => v.spring + v.rise;
  for (const [x, z] of [[4.5, 0], [4.5, 8], [0, 4], [9, 4]] as const) assert.ok(Math.abs(ceilingAt(CROSS, x, z) - top(CROSS)) < 1e-6);
  assert.equal(ceilingAt(CROSS, 0, 0), CROSS.spring);
  assert.deepEqual([ceilingAt(BARREL, 4, 0), ceilingAt(BARREL, 0, 4.5)], [top(BARREL), BARREL.spring]);
});
test("FA-E-32 Abgeplatzter Kalk bleibt unter der Höhe aus KALK, dahinter liegen Ziegel, sonst ist die Wand geschlossen", () => {
  const patches = flakes(kit, "test", [1.5, 4, 6.5]), made = cladding(kit, { w: 8, spring: 2.2, flaked: patches }), area = (list: readonly BufferGeometry[]) => list.flatMap(triangles).reduce((sum, [a, b, c]) => sum + b.clone().sub(a).cross(c.clone().sub(a)).length() / 2, 0);
  assert.equal(made.bricks.length, 3);
  for (const g of made.edges) { g.computeBoundingBox(); assert.ok(g.boundingBox!.max.y <= KALK.flaked && g.boundingBox!.min.y > 0, "Stelle zu hoch oder im Boden"); }
  const holes = 8 * 2.26 - area(made.face), behind = area(made.bricks);
  assert.ok(holes > 0.15 && holes < behind, `Löcher ${holes.toFixed(2)} m², Ziegel ${behind.toFixed(2)} m²`);
});
