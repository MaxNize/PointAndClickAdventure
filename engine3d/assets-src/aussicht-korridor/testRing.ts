// Prüft an den fertigen Ecken einer Aussicht, ob der Ring um das Incendium steht, wie man ihn vom Vorplatz kennt. Ring und Stein
// erkennt man an ihrer Tiefe: Der Stein steht genau in `DEPTH`, sein Lichtsaum 3 cm davor, der Ring wölbt sich weiter davor und dahinter.
import assert from "node:assert/strict";
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import { DEPTH } from "./ring.ts";

type Spot = { x: number; y: number; depth: number };
const most = (list: readonly Spot[], value: (p: Spot) => number): number => list.reduce((n, p) => Math.max(n, value(p)), -Infinity);
/** `inWindow` rechnet eine Ecke in ihren Ort in der Fensteröffnung zurück, wie ihn die Standardkamera sieht. `at`: Fuß des Steins */
export function checkRing(painting: BufferGeometry, at: V2, inWindow: (x: number, y: number, z: number) => Spot): void {
  const p = painting.attributes.position, all = Array.from({ length: p.count }, (_, i) => inWindow(p.getX(i), p.getY(i), p.getZ(i))).map(({ x, y, depth }) => ({ x: x - at[0], y: y - at[1], depth }));
  const rock = all.filter(({ x, depth }) => Math.abs(depth - DEPTH) < 1e-4 && Math.abs(x) < 0.6), ring = all.filter(({ depth }) => Math.abs(depth - DEPTH) > 0.04 && Math.abs(depth - DEPTH) < 1.2);
  assert.ok(ring.length > 800, `Ring fehlt: ${ring.length} Ecken`);
  const wide = most(rock, ({ x }) => Math.abs(x)), rise = most(rock, ({ y }) => y), left = most(ring, ({ x }) => -x), right = most(ring, ({ x }) => x);
  assert.ok(left > wide * 1.2 && right > wide * 1.2, `Ring von ${(-left).toFixed(3)} bis ${right.toFixed(3)}, Stein bis ${wide.toFixed(3)}`);
  assert.ok(most(ring, (q) => DEPTH - q.depth) > 0.8 && most(ring, (q) => q.depth - DEPTH) > 0.5, "Der Ring steht vor und hinter dem Stein");
  for (let i = 0; i < 16; i++) { const x = -left + ((i + 0.5) / 16) * (left + right), here = ring.filter((q) => q.depth < DEPTH + 0.1 && Math.abs(q.x - x) < (left + right) / 24), high = here.filter(({ y }) => y > rise * 0.1).length; assert.ok(high >= 20, `Lücke im Ring bei ${x.toFixed(2)}: ${high} Ecken`); }
  // Turm und drei Geschosse stehen links neben dem Stein, davor bleibt die Mauer niedrig, zur Sonne hin am niedrigsten.
  const top = (from: number, to: number) => most(ring.filter(({ x }) => x > from * wide && x < to * wide), ({ y }) => y) / rise;
  assert.ok(top(-2, -0.9) < 0.72 && top(-2, -0.9) > 0.5, `Turm ${top(-2, -0.9).toFixed(2)} der Höhe des Steins`);
  assert.ok(top(-0.7, 2) < 0.45, `Mauer vor dem Stein ${top(-0.7, 2).toFixed(2)} seiner Höhe`);
}
