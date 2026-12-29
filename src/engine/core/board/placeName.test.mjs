// Name eines Platzes (FA-E-74): eigener Name, sonst Klickziel, sonst Nummer.
import test from "node:test";
import assert from "node:assert/strict";
import { placeName } from "./placeName.ts";
import { OPEN, plan, start } from "./testBoard.mjs";

/** Namen aller Plätze, so wie beide Ansichten und Vorleser sie nennen */
function names(change) {
  const def = plan({ places: plan().places.map((p, i) => ({ ...p, ...change[i] })) }), { rt } = start(def);
  rt.runEffects([OPEN]);
  return def.places.map((_, i) => placeName(rt, def, i));
}

test("FA-E-74: Eine Station heißt nach ihrem text, sonst nach dem Klickziel, sonst nach der Nummer", () => {
  const box = { at: "hotspot-kiste" }, [target, second, third] = names([box]);
  assert.deepEqual([target === "Platz 1", second, third], [false, "Platz 2", "Platz 3"]);
  assert.deepEqual(names([{ ...box, text: "Der Flur" }, { text: "Der Hof" }, { text: "Das Tor" }]), ["Der Flur", "Der Hof", "Das Tor"]);
});
