import assert from "node:assert/strict";
import test from "node:test";
import { createGraphicsStore } from "../../src/app/graphicsStore.ts";
import { fillStore, parseArgs } from "./browser.mjs";

const known = { view: "wert", live: "flag" };

test("FA-E-31: Werte mit Leerzeichen oder Gleichheitszeichen, Gleichheitszeichen im Wert bleiben erhalten", () => {
  assert.deepEqual(parseArgs(["--view", "a", "--live"], known), { _: [], view: "a", live: true });
  assert.equal(parseArgs(["--view=q=1&r=2"], known).view, "q=1&r=2");
});

test("FA-E-31: unbekannte Option und fehlender Wert brechen ab", () => {
  assert.throws(() => parseArgs(["--veiw", "a"], known), /Unbekannte Option --veiw/);
  assert.throws(() => parseArgs(["--view"], known), /braucht einen Wert/);
});

/** Lässt `fillStore` wie in einer Seite laufen und gibt zurück, was das Spiel danach liest. */
function filled(t, { search = "", gpu = {}, text = null } = {}) {
  const storage = { getItem: () => text, setItem: (_, value) => { text = value; } };
  for (const [name, value] of Object.entries({ navigator: { gpu }, location: { search }, localStorage: storage })) {
    const own = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => { if (own) Object.defineProperty(globalThis, name, own); else delete globalThis[name]; });
  }
  fillStore("ultra");
  return { text, preset: createGraphicsStore({ storage }).values.preset };
}

test("FA-E-33: Werkzeuge legen ihre Stufe in den leeren Speicher, und das Spiel liest sie. Eine Wahl und Läufe ohne WebGPU bleiben, wie sie sind", (t) => {
  assert.equal(filled(t).preset, "ultra");
  assert.equal(filled(t, { text: '{"version":4,"preset":"niedrig","base":"niedrig"}' }).preset, "niedrig");
  assert.equal(filled(t, { search: "?backend=webgl" }).text, null);
  assert.equal(filled(t, { gpu: null }).text, null);
});
