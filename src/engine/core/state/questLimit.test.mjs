// Tests der Höchstmenge (FA-G-07): Jeder Erhalt läuft über `world.addItem`. Hat ein Questgegenstand seine
// Höchstmenge `maxCount` erreicht, lehnt die Engine jeden weiteren Erhalt ab, der Bestand bleibt bei `maxCount`, und es
// kommt das Ereignis `error` mit `inventory.quest-limit`. Alchemiegegenstände sind unbegrenzt. Ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";
import { createEventBus } from "../runtime/events.ts";
import { createWorld } from "./world.ts";

const itemEntry = (id, def) => [id, { def: { id, name: id, description: id, ...def }, iconSvg: "<svg/>", file: "" }];

function content(items) {
  const def = {
    id: "r",
    walkable: { outer: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 500, y: 500, facing: "front" } },
  };
  return {
    game: { player: "figur-a" },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(items), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

const ITEMS = [itemEntry("schluessel", { type: "quest", maxCount: 2 }), itemEntry("trank", { type: "alchemie" }), itemEntry("splitter", { type: "splitter", maxCount: 2 })];

function setup(items = ITEMS) {
  const rt = createRuntime(content(items), { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("inventoryChanged", (e) => log.push(`${e.item}=${e.count}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

const add = (item, n) => Array.from({ length: n }, () => ({ type: "addItem", item }));

test("FA-G-07: addItem über die Höchstmenge wird abgelehnt, Bestand = maxCount, Fehler inventory.quest-limit", () => {
  const { rt, log } = setup();
  const messages = [];
  rt.events.on("error", (e) => messages.push(e.message));
  rt.runEffects(add("schluessel", 4));
  assert.deepEqual(log, ["schluessel=1", "schluessel=2", "inventory.quest-limit", "inventory.quest-limit"]);
  assert.equal(rt.state.inventory.get("schluessel"), 2);
  assert.match(messages[0], /„schluessel“.*2/);
});

test("FA-G-07: nach removeItem unter der Höchstmenge ist wieder ein Erhalt möglich (Grenze gilt für den Bestand)", () => {
  const { rt, log } = setup();
  rt.runEffects([...add("schluessel", 2), { type: "removeItem", item: "schluessel" }, ...add("schluessel", 2)]);
  assert.deepEqual(log, ["schluessel=1", "schluessel=2", "schluessel=1", "schluessel=2", "inventory.quest-limit"]);
});

test("FA-G-07: Alchemiegegenstände ohne maxCount sind unbegrenzt", () => {
  const { rt, log } = setup();
  rt.runEffects(add("trank", 5));
  assert.equal(rt.state.inventory.get("trank"), 5);
  assert.ok(!log.includes("inventory.quest-limit"));
});

test("FA-G-07: die Höchstmenge kommt aus dem aktuellen Inhalt, auch nach replaceContent (FA-DEV-08)", () => {
  const { rt, log } = setup();
  rt.replaceContent(content([itemEntry("schluessel", { type: "quest", maxCount: 1 })]));
  rt.runEffects(add("schluessel", 2));
  assert.deepEqual(log, ["schluessel=1", "inventory.quest-limit"]);
});

test("FA-G-16: für den Splitter gilt die Höchstmenge wie für Questgegenstände", () => {
  const { rt, log } = setup();
  rt.runEffects(add("splitter", 3));
  assert.deepEqual(log, ["splitter=1", "splitter=2", "inventory.quest-limit"]);
});

test("FA-G-07: createWorld ohne Höchstmengen zählt ohne Grenze", () => {
  const state = { flags: new Set(), inventory: new Map() };
  const world = createWorld(state, createEventBus());
  for (let i = 0; i < 3; i++) world.addItem("x");
  assert.equal(state.inventory.get("x"), 3);
});
