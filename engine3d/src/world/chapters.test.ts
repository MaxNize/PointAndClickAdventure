// Kapitel eines durchgehenden Spiels, an drei winzigen Ebenen: Zusammenführen, das laufende Kapitel und der Anfang des nächsten.
import assert from "node:assert/strict";
import test from "node:test";
import { validateContent } from "@engine/core/content/validate.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { withStandIns } from "../content/standInSvg.ts";
import { chapterOf, joinChain, nextStart } from "./chapters.ts";
import { joinStack, type LevelFiles } from "./layerStack.ts";

const NAMES = ["eins", "zwei", "drei"].map((id) => ({ id, name: `Kapitel ${id}` }));
const game = (startRoom: string, more = {}) => ({ schemaVersion: 1, title: startRoom, startRoom, startSpawn: "start", player: "lio", defaults: { look: "a", useItem: "b", give: "c", combine: "d" }, text: { minMs: 1, msPerChar: 1 }, ...more });
const room = (id: string) => ({ schemaVersion: 1, id, name: id, walkable: { outer: [[0, 0], [100, 0], [100, 100], [0, 100]] }, depth: { far: { y: 0, scale: 1 }, near: { y: 100, scale: 1 } }, spawns: { start: { x: 50, y: 60, facing: "right" } } });
const level = (id: string, files: object = {}, layer?: object): LevelFiles => ({ files: { "content/game.json": game(id), "content/walkthrough.json": { von: id }, [`content/rooms/${id}/room.json`]: room(id), ...files }, errors: [], ...(layer && { layer: { file: `${id}/schicht.json`, text: JSON.stringify({ schemaVersion: 1, ...layer }) } }) });
const item = { schemaVersion: 1, id: "muenze", name: "Münze", description: "Rund.", type: "quest", maxCount: 2 };
const LEVELS = (): [LevelFiles, LevelFiles, LevelFiles] => [
  level("eins", { "content/items/muenze/item.json": item }),
  level("zwei", {}, { since: "zwei.begonnen", start: { flags: ["fest"], inventory: [] } }),
  // `counter.` darf nur im festen Anfang der obersten Schicht stehen. Der Kern muss die Stelle kennen.
  level("drei", { "content/counters/schritte.json": { schemaVersion: 1, id: "schritte", stations: 3, arrived: [{ type: "setFlag", flag: "fest" }] } }, { since: "drei.begonnen", start: { flags: ["zwei.begonnen", "counter.schritte.1"], inventory: [] } }),
];
const joined = joinChain(NAMES, ...LEVELS()), { content, errors: invalid } = validateContent(withStandIns(joined.files), joined.carried), { chapters } = joined;
const end = (more: Partial<SavedState> = {}): SavedState => ({ schemaVersion: 1, room: "eins", player: { x: 1, y: 1, facing: "left" }, inventory: [{ item: "muenze", count: 2 }], flags: ["b", "a"], ...more });

test("FA-E-92: Ein durchgehendes Spiel beginnt mit Spieldatei und Lösungsweg des untersten Spiels, sonst ist es der Stapel", () => {
  const stack = joinStack(...LEVELS());
  // Die Spielfigur fehlt den Ebenen, sonst ist alles gültig.
  assert.deepEqual([joined.errors, invalid.map(({ message }) => message)], [[], ["player: Figur „lio“ gibt es nicht"]]);
  assert.deepEqual([joined.files["content/game.json"], joined.files["content/walkthrough.json"]], [game("eins"), { von: "eins" }]);
  assert.deepEqual({ ...joined.files, "content/game.json": 0, "content/walkthrough.json": 0 }, { ...stack.files, "content/game.json": 0, "content/walkthrough.json": 0 });
  assert.deepEqual([joined.carried, "layer" in joined, joined.ownFiles], [stack.carried, false, stack.ownFiles]);
  assert.deepEqual(chapters, [{ id: "eins", name: "Kapitel eins", startRoom: "eins", startSpawn: "start" }, { id: "zwei", name: "Kapitel zwei", since: "zwei.begonnen", startRoom: "zwei", startSpawn: "start" }, { id: "drei", name: "Kapitel drei", since: "drei.begonnen", startRoom: "drei", startSpawn: "start" }]);
});

test("FA-E-92: Eine ungültige Spieldatei eines Kapitels ist ein Fehler, obwohl der Kern sie nie sieht", () => {
  const [eins, zwei, drei] = LEVELS(), { errors } = joinChain(NAMES, eins, { ...zwei, files: { ...zwei.files, "content/game.json": { schemaVersion: 1 } } }, drei);
  assert.ok(errors.length > 0 && errors.every(({ code, message }) => code === "content.schema" && message.startsWith("Kapitel zwei: ")), JSON.stringify(errors));
});

test("FA-E-92: Es läuft das höchste Kapitel, dessen Flag gesetzt ist", () => {
  const at = (...flags: string[]) => chapterOf(chapters, new Set(flags));
  assert.deepEqual([at(), at("a"), at("zwei.begonnen"), at("zwei.begonnen", "drei.begonnen"), at("drei.begonnen")], [0, 0, 1, 2, 2]);
});

test("FA-E-92: Das nächste Kapitel beginnt mit allen Flags und Gegenständen an seinem Platz, nach dem letzten kommt keines", () => {
  const state = { schemaVersion: 1, room: "zwei", player: { x: 50, y: 60, facing: "right" }, inventory: [{ item: "muenze", count: 2 }], flags: ["b", "a", "zwei.begonnen"] };
  assert.deepEqual(nextStart(content, chapters, end()), { ok: true, chapter: 1, state });
  const third = nextStart(content, chapters, state as SavedState);
  assert.deepEqual(third?.ok && [third.chapter, third.state.room, third.state.flags], [2, "drei", ["b", "a", "zwei.begonnen", "drei.begonnen"]]);
  assert.equal(nextStart(content, chapters, end({ flags: ["zwei.begonnen", "drei.begonnen"] })), undefined);
});

test("FA-E-92: Passt der Endstand nicht zum nächsten Kapitel, nennt `stand.chapter-start` den Grund", () => {
  const wrong = (list = chapters, more: Partial<SavedState> = {}) => { const next = nextStart(content, list, end(more)); return next && !next.ok ? [next.error.code, next.error.message] : next; };
  const moved = (more: object) => chapters.map((c, i) => (i === 1 ? { ...c, ...more } : c));
  assert.deepEqual(wrong(chapters, { inventory: [{ item: "muenze", count: 3 }] }), ["stand.chapter-start", "„Kapitel zwei“ kann nicht beginnen: Gegenstand „muenze“: 3 Exemplare, Höchstmenge 2 (state.quest-limit)"]);
  assert.deepEqual(wrong(moved({ startSpawn: "fehlt" })), ["stand.chapter-start", "„Kapitel zwei“ kann nicht beginnen: Platz „fehlt“ im Raum „zwei“ gibt es nicht"]);
  assert.deepEqual(wrong(moved({ startRoom: "weg" })), ["stand.chapter-start", "„Kapitel zwei“ kann nicht beginnen: Platz „start“ im Raum „weg“ gibt es nicht"]);
});
