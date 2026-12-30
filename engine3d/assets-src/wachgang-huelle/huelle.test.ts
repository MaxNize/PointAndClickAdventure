// Die Bögen sind wirklich offen, dazwischen ist die Mauer dicht, und die Nischen bieten Platz für eine Person.
import assert from "node:assert/strict";
import test from "node:test";
import { Ray, Vector3, type BufferGeometry } from "three";
import { createKit } from "../kit/index.ts";
import { Masonry } from "../platz-ring/masonry.ts";
import { arcade } from "./arcade.ts";
import { worn } from "./floor.ts";
import { ARCH, GAPS, NICHE, PIER, PIERS } from "./plan.ts";

const made = createKit("wachgang-huelle"), kit = (made as unknown as { kit?: typeof made }).kit ?? made, wall = new Masonry();
arcade(wall, (kit as unknown as { rng(seed: string): () => number }).rng("bogen"));
const mesh = wall.done();
/** Vorderste Stelle der Mauer in Blickrichtung vom Gang nach hinten, null: frei */
function first(g: BufferGeometry, x: number, y: number): number | null {
  const ray = new Ray(new Vector3(x, y, 4), new Vector3(0, 0, -1)), at = g.getAttribute("position"), index = g.index!, [a, b, c, hit] = [0, 1, 2, 3].map(() => new Vector3()) as [Vector3, Vector3, Vector3, Vector3];
  let best: number | null = null;
  for (let i = 0; i < index.count; i += 3) if (ray.intersectTriangle(a.fromBufferAttribute(at, index.getX(i)), b.fromBufferAttribute(at, index.getX(i + 1)), c.fromBufferAttribute(at, index.getX(i + 2)), true, hit)) best = Math.max(best ?? -9, hit.z);
  return best;
}

test("FA-E-31: Jeder Bogen im Wachgang ist bis unter den Scheitel offen", () => {
  for (const x of GAPS) for (const [dx, y] of [[-1, 0.3], [1, 0.3], [0, 1.8], [-1, 2.5], [1, 2.5], [0, ARCH.spring + ARCH.half - 0.1], [0.7, 3.3]] as const) assert.equal(first(mesh, x + dx, y), null, `Bogen ${x}, ${dx} / ${y}`);
});
test("FA-E-31: Zwischen den Bögen und darüber steht Mauer, nur Pfeiler 1 und 3 haben eine Nische", () => {
  PIERS.forEach((x, i) => {
    const deep = PIER.front - first(mesh, x + 0.03, 1.2)!, niche = (NICHE.piers as readonly number[]).includes(i);
    assert.ok(niche ? Math.abs(deep - NICHE.deep) < 0.05 : Math.abs(deep) < 0.05, `Pfeiler ${i + 1}: ${deep}`);
  });
  for (const x of GAPS) for (const y of [3.95, 4.6, 5.4]) assert.ok(first(mesh, x + 0.03, y) !== null, `über Bogen ${x} bei ${y}`);
});
test("FA-E-31: Ausgetreten ist der Boden vor den Posten, nicht an der Rückseite und nicht an den Enden", () => {
  for (const x of [PIERS[1], PIERS[3]]) assert.ok(worn(x, 2.3) > 0.7);
  for (const [x, z] of [[8, 0.4], [8, 4.4], [0.5, 2.3], [16, 2.3]] as const) assert.equal(worn(x, z), 0);
});
