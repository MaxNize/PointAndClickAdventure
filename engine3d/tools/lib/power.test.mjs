import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import "./alias.mjs";

// Weicht der Wert ab, baut dieser Rechner andere GLB als die übrigen, und das gebackene Licht passt nicht mehr zu ihnen.
test("FA-E-31: Potenzen: 200.000 Werte haben auf jedem Rechner und in jeder Node-Fassung dieselben Bits", () => {
  let seed = 12345;
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, values = new Float64Array(200_000);
  for (let i = 0; i < values.length; i++) values[i] = (next() * 5) ** (next() * 6 - 2);
  assert.equal(createHash("sha256").update(new Uint8Array(values.buffer)).digest("hex").slice(0, 16), "6dcaa830563b264e");
});

test("FA-E-31: Potenzen: auch was Node beim Lesen einer Datei ausrechnet, folgt der eigenen Rechnung", () => {
  assert.equal(10 ** -5, Math.pow(Number("10"), Number("-5")));
});
