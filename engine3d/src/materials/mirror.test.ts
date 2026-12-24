import assert from "node:assert/strict";
import test from "node:test";
import { float } from "three/tsl";
import { createLibrary } from "./library.ts";
import { MIRRORS, mirrorMask } from "./mirror.ts";
import { MATERIAL_NAMES } from "./names.ts";

test("FA-E-32: Nur Boden, Fliesen und Buntmetall spiegeln im Bildraum, alles andere schreibt keine Maske", () => {
  assert.deepEqual([...MIRRORS].sort(), ["dielen", "fliese", "gold", "kupfer", "messing"]);
  const library = createLibrary(), masked = MATERIAL_NAMES.filter((name) => library.get(name).mrtNode?.has("normal") && !library.get(name).transparent);
  assert.deepEqual(masked.sort(), [...MIRRORS].sort());
  const one = float(1), input = { rough: one, metal: one, wear: one };
  assert.equal(mirrorMask("stein", input), undefined);
  assert.ok(mirrorMask("dielen", input), "auch ohne Öl, mit muster=aus");
});
