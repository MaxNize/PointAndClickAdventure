import assert from "node:assert/strict";
import test from "node:test";
import { outline } from "../kulisse/pfad.ts";
import { outlines } from "./path.ts";

test("FA-E-32: path: liest dieselben Umrisse wie der Leser der Kulisse", () => {
  const d = "M12,4 L30,8 Q40,20 30,30 A10,10 0 0 1 12,28 Z";
  assert.deepEqual(outlines(d)[0].map((p) => p.map((v) => v.toFixed(9))), outline(d).map((p) => p.map((v) => v.toFixed(9))));
});

test("FA-E-32: path: C trifft Anfang, Mitte und Ende, mehrere Züge bleiben getrennt", () => {
  const [a, b] = outlines("M0,0 C0,8 8,8 8,0 Z M20,0 L24,0 L24,4 Z", { steps: 4 });
  assert.deepEqual(a, [[0, 0], [1.25, 4.5], [4, 6], [6.75, 4.5], [8, 0]]);
  assert.deepEqual(b, [[20, 0], [24, 0], [24, 4]]);
});

test("FA-E-32: path: Unbekanntes bricht ab, statt still falsch zu zeichnen", () => {
  assert.throws(() => outlines("M0,0 h4 Z"), /„h“/);
  assert.throws(() => outlines("M0,0 C1,1 2,2 Z"), /6 Zahlen/);
});
