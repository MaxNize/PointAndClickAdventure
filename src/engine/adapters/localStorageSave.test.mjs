// Tests des localStorage-Adapters (FA-E-21 Speichern). Ohne Browser: Ein Ersatz für Storage steht für localStorage.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../core/runtime/runtime.ts";
import { localStorageSave, SAVE_KEY } from "./localStorageSave.ts";

function fakeStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, String(v)), data };
}

const content = () => ({
  game: { player: "figur-a" },
  rooms: new Map([["r", { def: { id: "r", walkable: { outer: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] }, depth: { far: { y: 0, scale: 1 }, near: { y: 1000, scale: 1 } }, spawns: { start: { x: 500, y: 500, facing: "front" } } }, svg: "", file: "" }]]),
  characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
  items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
});

test("FA-E-21: der Adapter schreibt unter SAVE_KEY und liest denselben Text, ohne Eintrag undefined", () => {
  const storage = fakeStorage();
  const store = localStorageSave(() => storage);
  assert.equal(store.read(), undefined);
  store.write('{"a":1}');
  assert.equal(storage.data.get(SAVE_KEY), '{"a":1}');
  assert.equal(store.read(), '{"a":1}');
});

test("FA-E-21: gesperrter Speicher: Anlegen wirft nicht, save liefert save.failed", () => {
  const blocked = () => {
    throw new Error("SecurityError: Zugriff verweigert");
  };
  let store;
  assert.doesNotThrow(() => (store = localStorageSave(blocked)));
  const rt = createRuntime(content(), { room: "r", spawn: "start" }, [], store);
  const result = rt.dispatch({ type: "save" });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "save.failed");
});
