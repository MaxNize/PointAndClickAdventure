// Die Brandflecken auf dem Vorführtisch sahen aus wie ein Kachelmuster: gleich groß, paarweise am Schiefer, innen gleichmäßige Schollen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { burns } from "./top.ts";

const middle = ({ box: [a, b, c, d] }: (typeof burns)[number]) => [(a + c) / 2, (b + d) / 2] as const;
/** Weite des verkohlten Kerns in 24 Richtungen, in Metern */
const rays = (burn: (typeof burns)[number]): number[] => Array.from({ length: 24 }, (_, i) => {
  const [x, z] = middle(burn), a = (i / 24) * 2 * Math.PI; let far = 0;
  for (let r = 0; r < 0.3; r += 0.002) if (burn.coal(x + Math.cos(a) * r, z + Math.sin(a) * r) > 0.5) far = r;
  return far;
});

test("FA-E-40: Vorführtisch: Brandflecken sind verschieden groß, ausgefranst und stehen nicht in Reihe", () => {
  const area = burns.map((b) => rays(b).reduce((s, r) => s + r * r, 0));
  assert.ok(Math.max(...area) > 20 * Math.min(...area), "Ein großer Brand und kleine Spritzer");
  const large = burns.filter((_, i) => area[i]! > Math.max(...area) / 12);
  for (const [i, b] of large.entries()) {
    const r = rays(b);
    assert.ok(Math.max(...r) > 1.6 * Math.min(...r), `Brand ${i + 1} ist fast rund`);
    for (const other of large.slice(i + 1)) { const [x, z] = middle(b), [u, v] = middle(other); assert.ok(Math.abs(x - u) > 0.01 && Math.abs(z - v) > 0.01, "Zwei Brände stehen in einer Reihe"); }
  }
  assert.ok(large.length >= 2 && large.length < burns.length);
});
