// Welche Klänge der Schritt „klang“ zusammen mischt, ohne Browser (FA-E-52).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadGame } from "../../src/world/loadGame.ts";
import { gameNamed } from "../lib/games.mjs";
import { inVisit, listener, mixesOf, roomMixes, soundsOf, widest } from "./soundMixes.mjs";
import { judge, loudest } from "./soundRules.mjs";

const set = (...keys) => new Set(keys);
/** Ein Raum mit zwei Dauerklängen, die sich ausschließen, einem Takt und zwei Einzelklängen */
const SOUNDS = { all: ["hall", "links", "rechts", "tick", "schlag", "knall"], conditional: set("links", "rechts", "tick", "schlag", "knall"), tails: set("tick"), once: set("schlag", "knall"), own: set("links", "rechts", "tick", "schlag", "knall") };
const together = (mixes, ...keys) => mixes.some((mix) => keys.every((key) => mix.includes(key)));
const kapitel = (id) => { const game = loadGame(gameNamed(id)); return { game, ...roomMixes(game, gameNamed(id)) }; };
const kapitel2 = kapitel("kapitel2");

test("FA-E-52: Was sich ausschließt, liegt nie in einer Menge, was zusammen vorkommt, in einer", () => {
  const mixes = mixesOf(SOUNDS, [[set("links"), set(), set("rechts", "tick")]]);
  assert.ok(!together(mixes, "links", "rechts"));
  assert.ok(together(mixes, "rechts", "tick", "hall"));
  assert.ok(mixes.every((mix) => mix.includes("hall")), "ohne Bedingung klingt es immer");
});

test("FA-E-52: Ein Einzelklang zählt ab dem Stand davor bis zum Verlassen des Raums, ein Takt noch im nächsten Stand", () => {
  const steps = inVisit([set("tick"), set("links"), set("schlag"), set("rechts")], SOUNDS).map((s) => [...s].sort());
  assert.deepEqual(steps, [["tick"], ["links", "schlag", "tick"], ["schlag"], ["rechts", "schlag"]]);
  const next = mixesOf({ ...SOUNDS, own: set() }, [[set("schlag")], [set("links")]]);
  assert.ok(!together(next, "schlag", "links"), "ein neuer Aufenthalt beginnt ohne Nachklang");
});

test("FA-E-52: Ein eigener, nie erreichter Klang bleibt in jeder Menge, ein geerbter fällt weg", () => {
  const visits = [[set("links")], [set("rechts")]];
  const own = mixesOf(SOUNDS, visits), inherited = mixesOf({ ...SOUNDS, own: set("links", "rechts") }, visits);
  assert.equal(own.length, 2);
  assert.ok(own.every((mix) => ["tick", "schlag", "knall"].every((key) => mix.includes(key))));
  assert.ok(inherited.every((mix) => ["tick", "schlag", "knall"].every((key) => !mix.includes(key))));
});

test("FA-E-52: Ein Raum ohne Wege liefert genau eine Menge mit allem", () => {
  assert.deepEqual(mixesOf(SOUNDS), [SOUNDS.all]);
  const demo = kapitel("demo");
  for (const [room, mixes] of Object.entries(demo.mixes)) assert.deepEqual(mixes, [Object.keys(demo.game.worlds.get(room).sounds)], room);
});

test("FA-E-52: Mengen, die ganz in einer anderen stecken, fallen weg", () => {
  assert.deepEqual(widest([set("a"), set("a", "b"), set("b", "a"), set("c")]).map((s) => [...s]), [["a", "b"], ["c"]]);
});

test("FA-E-52: Solange eine Szene läuft, zählt alles, was ihre Marken anschalten können, sonst nichts davon", () => {
  const drive = (sound, when) => ({ when, drives: [{ do: "sound", sound }] }), mark = (name) => ({ flag: `szene.fahrt.${name}` });
  const world = { sounds: { vorn: { sound: "brunnen", gain: 1 }, hinten: { sound: "brunnen", gain: 1 } }, parts: {}, phases: {}, motions: {}, lights: {}, liquids: {}, changes: {}, emitters: {}, moods: {}, clips: {},
    signals: { a: drive("vorn", { all: [mark("los"), { not: mark("da") }] }), b: drive("hinten", mark("da")) } };
  const listen = listener(world, { hotspots: {} }, { conditional: set("vorn", "hinten") }), state = { flags: set(), inventory: new Map(), cutscenes: [] };
  assert.deepEqual([...listen(state)], []);
  assert.deepEqual([...listen({ ...state, cutscenes: ["fahrt"] })].sort(), ["hinten", "vorn"]);
  assert.deepEqual([...listen({ ...state, cutscenes: ["andere"] })], []);
});

test("FA-E-52: Schaltet eine Schicht einen geerbten Klang selbst, zählt er als ihr eigener", () => {
  const signals = { a: { when: { flag: "f" }, drives: [{ do: "sound", sound: "wind" }] } }, room = { sounds: { wind: { sound: "brunnen", gain: 1 } }, parts: {}, signals };
  assert.ok(soundsOf(room, [{ signals }]).own.has("wind"));
  assert.ok(!soundsOf(room, [{ signals: {} }]).own.has("wind"));
});

test("FA-E-52: Alle Wege laufen durch, und jeder eigene Klang des Kapitels wird gemischt", () => {
  const { game, mixes, errors } = kapitel2;
  assert.deepEqual(errors, []);
  for (const [room, sets] of Object.entries(mixes)) for (const key of Object.keys(game.world.ownFiles[`world3d/${room}/sounds.json`]?.sounds ?? {})) assert.ok(together(sets, key), `${room}: ${key}`);
});

test("FA-E-52: Klänge verschiedener Wegkreuzungen klingen nie zusammen, die einer Kreuzung schon", () => {
  const { kellerfluegel } = kapitel2.mixes;
  assert.ok(together(kellerfluegel, "kreuzung-1-links", "kreuzung-1-mitte", "kreuzung-1-rechts"));
  assert.ok(!together(kellerfluegel, "kreuzung-1-links", "kreuzung-3-links"));
});

test("FA-E-52: Die lauteste Menge zählt, und die Meldung nennt ihre Klänge", () => {
  const level = { room: "saal", volume: 0.7, peak: 0.4, rms: 0.05, limited: 0, sounds: ["wind"] }, loud = { ...level, peak: 0.82, limited: 0.01, sounds: ["knall", "wind"] }, quiet = { ...level, rms: 0.001 };
  assert.deepEqual(judge("spiel", loudest([level, quiet])), [], "Stille in einem Stand ist kein Fehler");
  const [error, ...more] = judge("spiel", loudest([level, loud, quiet]));
  assert.match(error, /spiel, saal: bei Lautstärke 0\.7 übersteuert, Spitze 0\.82.*knall, wind/);
  assert.deepEqual(more, []);
  assert.match(judge("spiel", loudest([{ ...loud, volume: 1, peak: 0.99 }]))[0], /voller Lautstärke Spitze 0\.99/);
  assert.match(judge("spiel", loudest([quiet]))[0], /fast stumm/);
  assert.match(judge("spiel", [])[0], /kein Raum/);
});
