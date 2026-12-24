import assert from "node:assert/strict";
import test from "node:test";
import { DISPLAY_KEY, keepDisplay, readDisplay } from "./displayStore.ts";
import { createSettings } from "./settings.ts";

const memory = (text: string | null = null) => { const map = new Map(text === null ? [] : [[DISPLAY_KEY, text]]); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), get text() { return map.get(DISPLAY_KEY); } }; };

test("FA-E-38: Die Wahl der Figuren übersteht den Neustart", () => {
  const storage = memory(), first = createSettings();
  keepDisplay(first, storage);
  first.set({ volume: 0.2 });
  assert.equal(storage.text, undefined, "Fremde Einstellungen schreiben hier nichts");
  first.set({ figures: "farbig" });
  const second = createSettings();
  keepDisplay(second, storage);
  assert.equal(second.values.figures, "farbig");
});

test("FA-E-38: Die Adresse geht vor und bleibt aus dem Speicher", () => {
  const storage = memory('{"figures":"farbig"}'), settings = createSettings();
  keepDisplay(settings, storage, { figures: "dunkel" });
  assert.equal(settings.values.figures, "dunkel");
  settings.set({ muted: true });
  assert.equal(storage.text, '{"figures":"farbig"}');
});

test("FA-E-38: Kaputtes im Speicher zählt wie nichts, ein gesperrter Speicher hält nichts auf", () => {
  for (const text of [null, "{", "3", '{"figures":"bunt"}']) assert.deepEqual(readDisplay(text), {});
  const locked = () => { throw new Error("gesperrt"); }, settings = createSettings();
  keepDisplay(settings, { getItem: locked, setItem: locked });
  settings.set({ figures: "farbig" });
  assert.equal(settings.values.figures, "farbig");
});
