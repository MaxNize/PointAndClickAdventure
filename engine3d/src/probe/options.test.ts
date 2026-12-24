import assert from "node:assert/strict";
import test from "node:test";
import { readOptions } from "./options.ts";

test("FA-E-33: Vorgabe ist Hoch bei 2560 × 1440 mit der Last aus dem Plan", () => {
  const o = readOptions("");
  assert.equal(o.quality.name, "hoch");
  assert.deepEqual(o.output, [2560, 1440]);
  assert.deepEqual([o.triangles, o.calls], [450_000, 250]);
});

test("FA-E-33: Schalter nehmen Teile heraus, ohne die Stufe zu verändern", () => {
  assert.equal(readOptions("off=ao,bloom").quality.ao, null);
  assert.notEqual(readOptions("").quality.ao, null);
  assert.equal(readOptions("off=shadow").quality.godrays, null, "Lichtbahnen brauchen die Schattenkarte");
});

test("FA-E-33: Tippfehler brechen ab, statt still etwas anderes zu messen", () => {
  for (const bad of ["quality=high", "backend=metal", "off=gtao", "width=abc", "calls=0"]) assert.throws(() => readOptions(bad), bad);
});
