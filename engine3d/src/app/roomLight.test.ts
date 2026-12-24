import assert from "node:assert/strict";
import test from "node:test";
import { ownLights } from "./roomLight.ts";

test("FA-E-39: ein Spiel lädt nur das gebackene Licht seiner eigenen Räume", () => {
  const built = { foyer: [], galerie: ["statue-goettin"], zimmer: ["bett"] };
  assert.deepEqual(ownLights(built, [{ room: "zimmer" }, { room: "korridor" }]), { zimmer: ["bett"] });
  assert.deepEqual(ownLights(built, []), {});
});
