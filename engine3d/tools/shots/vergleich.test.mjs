import assert from "node:assert/strict";
import test from "node:test";
import { pages, queryFor } from "./vergleich.mjs";

test("FA-E-38: Beide Stände haben volle Innenauflösung, nur vorher hat das alte Licht", () => {
  assert.equal(queryFor("nachher"), "gfx=upscale%3Anative");
  assert.equal(queryFor("vorher"), "gfx=upscale%3Anative&licht=alt");
  assert.equal(queryFor("vorher", "licht=neu&backend=webgl"), "gfx=upscale%3Anative&licht=neu&backend=webgl");
});

test("FA-E-38: Nur Einträge mit gleichem Raum und Spielstand teilen sich eine Seite", () => {
  assert.deepEqual(pages([{ room: "a", name: "1" }, { room: "a", name: "2" }, { room: "a", flags: ["x"], name: "3" }]).map(([, l]) => l.length), [2, 1]);
});
