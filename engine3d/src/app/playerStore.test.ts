import assert from "node:assert/strict";
import test from "node:test";
import { readGameOptions } from "./options.ts";
import { createPlayerStore as create, PLAYER_STORE } from "./playerStore.ts";

const createPlayerStore = (options: Partial<Parameters<typeof create>[0]> = {}) => create({ players: ["lio", "vita"], ...options });
const memory = (text?: string) => { const map = new Map(text === undefined ? [] : [[PLAYER_STORE, text]]); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), get text() { return map.get(PLAYER_STORE); } }; };

test("FA-E-38: Vita: Vorgabe ist Lio, danach die letzte Wahl", () => {
  const storage = memory(), first = createPlayerStore({ storage });
  let calls = 0;
  first.subscribe(() => calls++);
  assert.equal(first.value, "lio");
  first.choose("lio");
  assert.equal(calls, 0);
  first.choose("vita");
  assert.equal(calls, 1);
  assert.equal(createPlayerStore({ storage }).value, "vita");
});

test("FA-E-38: Vita: Die Adresse geht vor und bleibt aus dem Speicher, Unbekanntes ist ein Fehler", () => {
  const storage = memory("lio");
  assert.equal(createPlayerStore({ storage, address: readGameOptions("?figur=vita").player }).value, "vita");
  assert.equal(storage.text, "lio");
  assert.equal(readGameOptions("").player, undefined);
  assert.throws(() => createPlayerStore({ address: readGameOptions("?figur=hubert").player }), /Unbekannte figur „hubert“. Es gibt: lio, vita/);
});

test("FA-E-38: Vita: Kaputter oder gesperrter Speicher zählt wie keiner", () => {
  for (const text of ["hubert", "", "{"]) assert.equal(createPlayerStore({ storage: memory(text) }).value, "lio");
  const denied = () => { throw new Error("gesperrt"); }, store = createPlayerStore({ storage: { getItem: denied, setItem: denied } });
  store.choose("vita");
  assert.equal(store.value, "vita");
});

test("FA-E-38: Vita: Mit dem Kapitel steht die Figur fest", () => {
  const storage = memory(), store = createPlayerStore({ storage });
  store.lock();
  store.choose("vita");
  assert.equal(store.value, "lio");
  assert.equal(storage.text, undefined);
});

test("FA-E-39: ein Spiel mit einer Figur beginnt mit ihr, auch wenn der Speicher eine der Demo kennt", () => {
  const storage = memory("lio");
  assert.equal(createPlayerStore({ players: ["vita"], storage }).value, "vita");
  assert.equal(storage.text, "lio");
});
