import assert from "node:assert/strict";
import test from "node:test";
import { parseArgs } from "./browser.mjs";

const known = { view: "wert", live: "flag" };

test("FA-E-31: Werte mit Leerzeichen oder Gleichheitszeichen, Gleichheitszeichen im Wert bleiben erhalten", () => {
  assert.deepEqual(parseArgs(["--view", "a", "--live"], known), { _: [], view: "a", live: true });
  assert.equal(parseArgs(["--view=q=1&r=2"], known).view, "q=1&r=2");
});

test("FA-E-31: unbekannte Option und fehlender Wert brechen ab", () => {
  assert.throws(() => parseArgs(["--veiw", "a"], known), /Unbekannte Option --veiw/);
  assert.throws(() => parseArgs(["--view"], known), /braucht einen Wert/);
});
