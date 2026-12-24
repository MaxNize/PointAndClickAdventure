// Der Umriss des Monds aus der Zeichnung: Bogen mit Radius 40, die lange Seite herum.
import assert from "node:assert/strict";
import { test } from "node:test";
import { outline } from "./pfad.ts";

test("FA-E-32: Bogen: gleicher Radius, lange Seite, Ende auf dem Zielpunkt", () => {
  const p = outline("M1222,222 A40,40 0 1 0 1262,284", 4, 10), [a, b] = [p[0], p[p.length - 1]];
  assert.ok(Math.hypot(b[0] - 1262, b[1] - 284) < 1e-9);
  // Mittelpunkt aus drei Punkten
  const c = p[Math.floor(p.length / 2)], d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), q = (v: readonly [number, number]) => v[0] ** 2 + v[1] ** 2;
  const m = [(q(a) * (b[1] - c[1]) + q(b) * (c[1] - a[1]) + q(c) * (a[1] - b[1])) / d, (q(a) * (c[0] - b[0]) + q(b) * (a[0] - c[0]) + q(c) * (b[0] - a[0])) / d];
  for (const v of p) assert.ok(Math.abs(Math.hypot(v[0] - m[0], v[1] - m[1]) - 40) < 1e-6);
  assert.ok(Math.min(...p.map((v) => v[0])) < 1195, "der Rücken des Monds liegt links");
});
test("FA-E-32: Kurven und gerade Stücke: Punktzahl und Ende", () => {
  assert.deepEqual(outline("M0,0 L4,0 Q8,0 8,4 Z", 2), [[0, 0], [4, 0], [7, 1], [8, 4]]);
});
