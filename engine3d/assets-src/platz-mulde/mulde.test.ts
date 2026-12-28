// Die Mulde: Trümmer sind geschlossene Körper, alles kippt vom Einschlag weg, und der Stein steckt im Boden.
import assert from "node:assert/strict";
import test from "node:test";
import { createKit } from "../kit/index.ts";
import { rock } from "../platz-stein/skin.ts";
import { footOf } from "../platz-stein/stone.ts";
import { bank } from "./bank.ts";
import { Body } from "./body.ts";
import { paving } from "./debris.ts";
import { away, lieOf, radius } from "./ground.ts";

const { kit } = createKit("platz-mulde"), lie = lieOf(kit.noise, footOf(createKit("platz-stein").kit));

test("FA-E-40: Ein mehrfach gebrochener Brocken hat keine offene Kante", () => {
  const roll = kit.rng("probe");
  for (let i = 0; i < 40; i++) {
    const { faces } = Body.box(1, 0.5, 0.7).chipped(roll, [1, 0.5, 0.7], 6, 0.5);
    // Summe aller Flächen mal Normale ist null, genau dann ist der Körper geschlossen.
    const sum = [0, 0, 0];
    for (const f of faces) for (let k = 1; k < f.length - 1; k++) { const [a, b, c] = [f[0]!, f[k]!, f[k + 1]!], u = [0, 1, 2].map((q) => b[q]! - a[q]!), v = [0, 1, 2].map((q) => c[q]! - a[q]!); [0, 1, 2].forEach((q) => { sum[q]! += u[(q + 1) % 3]! * v[(q + 2) % 3]! - u[(q + 2) % 3]! * v[(q + 1) % 3]!; }); }
    assert.ok(Math.hypot(...sum) < 2e-3, `Brocken ${i}: ${sum}`);
  }
});

test("FA-E-40: Die Platten am Rand der Mulde kippen vom Einschlag weg, je näher am Rand, desto steiler", () => {
  const g = paving(kit, lie).done(), p = g.attributes.position!, n = g.attributes.normal!, lean = { near: [0, 0], far: [0, 0] };
  for (let i = 0; i < p.count; i++) {
    if (n.getY(i) < 0.5) continue;
    const [x, z] = [p.getX(i), p.getZ(i)], [ax, az] = away(x, z), r = radius(x, z), to = r < 27 ? lean.near : r > 28.5 ? lean.far : undefined;
    if (to) { to[0]! += n.getX(i) * ax + n.getZ(i) * az; to[1]! += 1; }
  }
  const [near, far] = [lean.near, lean.far].map(([sum, many]) => sum! / many!) as [number, number];
  assert.ok(near > 0.2 && near > 2 * far, `am Rand ${near.toFixed(2)}, an der Brüstung ${far.toFixed(2)}`);
});

test("FA-E-40: Der Stein steckt im Boden: Davor steht aufgeworfene Erde, dahinter liegt eine Fuge, und der Fels darin ist fast schwarz", () => {
  for (let x = 5; x < 36; x += 0.5) {
    const face = -25 - lie.gap(x, -25), wall = lie.at(x, face + 1.4), joint = lie.at(x, face + 0.05);
    assert.ok(joint < wall - 0.5 && joint > -8, `x ${x}: Fuge ${joint.toFixed(2)}, Erde ${wall.toFixed(2)}`);
    assert.ok(Math.abs(wall - bank(kit.noise, x)) < 0.8, `x ${x}: Der Stein wird auf falscher Höhe dunkel`);
  }
  const place = { y: 1, normal: [0, 0, 1] as const, spot: { n: 99, w: 0.1, d: 7, dx: 0, dy: 0, mesh: 1 }, sky: 0.6, own: 0.5, broken: 0 };
  assert.ok(rock({ ...place, above: -0.3 })[2] < 0.35 * rock({ ...place, above: 3 })[2]);
});

test("FA-E-34: Nachts ist der Fels am Fuß dunkler, der Schein der Risse bleibt gleich", () => {
  const spot = { n: 1.8, w: 1, d: 0.8, dx: 0, dy: 1, mesh: 1 }, place = { y: 1, normal: [0, 0.7, 0.7] as const, sky: 0.6, own: 0.5, broken: 0, above: 3 }, dull = { ...spot, dy: -1 };
  for (const night of [false, true]) assert.ok(rock({ ...place, spot }, night)[0] > rock({ ...place, spot: dull }, night)[0]);
  const glow = (night: boolean) => rock({ ...place, spot }, night)[0] - rock({ ...place, spot: dull }, night)[0];
  assert.ok(Math.abs(glow(true) - glow(false)) < 1e-9);
  assert.ok(rock({ ...place, spot }, true)[2] < 0.5 * rock({ ...place, spot }, false)[2]);
});
