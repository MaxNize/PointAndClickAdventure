import assert from "node:assert/strict";
import test from "node:test";
import { area } from "../kit/outline.ts";
import { facets, light, outline } from "./face.ts";

test("FA-E-32: die Facetten füllen die Öffnung lückenlos und ohne Überlappung", () => {
  const sum = facets.reduce((s, [a, b, c]) => s + ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2, 0);
  assert.ok(Math.abs(sum - area(outline)) < 1e-6, `Facetten ${sum}, Öffnung ${area(outline)}`);
  // Jede Kante innen gehört genau zwei Facetten, am Rand einer
  const edges = new Map<string, number>(), key = (p: readonly number[]) => p.map((v) => v.toFixed(5)).join();
  for (const f of facets) for (let k = 0; k < 3; k++) { const e = [key(f[k]!), key(f[(k + 1) % 3]!)].sort().join("|"); edges.set(e, (edges.get(e) ?? 0) + 1); }
  assert.equal([...edges.values()].filter((n) => n > 2).length, 0);
  assert.equal([...edges.values()].filter((n) => n === 1).length, outline.length);
});

test("FA-E-32: gemalt wie gewölbt: Stirn und Wange links hell, rechts im Schatten", () => {
  const at = (x: number, y: number) => {
    for (const [a, b, c] of facets) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const, n = u[0] * v[1] - u[1] * v[0];
      const s = ((x - a[0]) * v[1] - (y - a[1]) * v[0]) / n, r = (u[0] * (y - a[1]) - u[1] * (x - a[0])) / n;
      if (s < 0 || r < 0 || s + r > 1) continue;
      const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], n], l = Math.hypot(...m);
      return light([x, y, a[2] + s * u[2] + r * v[2]], [m[0]! / l, m[1]! / l, m[2]! / l]);
    }
    throw new Error("daneben");
  };
  assert.ok(at(-0.12, 0.3) > at(0.12, 0.3) + 0.15, "Stirn");
  assert.ok(at(-0.1, 0) > at(0.1, 0) + 0.3, "Die Nase wirft ihren Schatten auf die rechte Wange");
  assert.ok(at(0, 0.3) > at(0, -0.2) + 0.3, "unter dem Kinn ist es dunkel");
});
