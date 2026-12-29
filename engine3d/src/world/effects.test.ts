// Bildstimmung, Verwandlung und Flüssigkeit als Daten: Antriebe, Schema, Verweise und der Fingerabdruck des Lichts.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { holdKeys, lightKey } from "../../tools/licht/key.mjs";
import { EDGE } from "../features/effects/snowField.ts";
import { createRoomDrives } from "./drives.ts";
import { checkEffects, unchanged } from "./effectChecks.ts";
import { composeEffects } from "./effects.ts";
import { formatIssue, type Issue } from "./issues.ts";
import { composeRooms } from "./room3d.ts";
import { checkRoom } from "./roomChecks.ts";
import { content, worlds } from "./testWorld.ts";

const FILE = "world3d/foyer/effekte.json", base = { schemaVersion: 1, id: "foyer", frame: worlds.get("foyer")!.frame, assets: [{ id: "brunnen" }] };
const compose = (fragment: object, file = FILE) => { const { rooms, issues } = composeRooms({ "world3d/foyer/base.json": base, [file]: { schemaVersion: 1, ...fragment } }); return { composed: rooms.get("foyer")!, issues }; };
const LIQUID = { node: "pivot:wasserstand", shape: "schnitt", fill: 0.6, slosh: { hz: 2, damping: 0.15, max: 20 } }, CHANGE = { asset: "brunnen", to: "gold", from: ["emit:wunderkerze"], sec: 3, backSec: 1.5 };
const near = (a: number | undefined, b: number, what = "") => assert.ok(Math.abs(a! - b) < 1e-9, `${what} ${a} statt ${b}`);
const state = (...f: string[]) => ({ flags: new Set(f), inventory: new Map<string, number>() });
const drivesOf = (...drives: object[]) => {
  const { composed, issues } = compose({ changes: { putto: CHANGE }, liquids: { wasser: LIQUID }, signals: { probe: { when: { flag: "an" }, drives } } });
  assert.deepEqual(issues, []);
  return createRoomDrives(composed.room, content.rooms.get("foyer")!.def);
};

for (const fps of [30, 120]) test(`FA-E-31: Antriebe für Stimmung, Verwandlung und Flüssigkeit laufen als Rampe hin und zurück, ${fps} Bilder/s`, () => {
  const d = drivesOf({ do: "mood", mood: "werk", ms: 1000, offMs: 2000, share: 0.8 }, { do: "change", change: "putto" }, { do: "liquid", liquid: "wasser", fill: 1, stir: 1, ms: 1000 });
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec * fps); i++) d.update(1 / fps); };
  d.sync(state(), { snap: true });
  assert.deepEqual([d.moods.get("werk"), d.changed.get("putto"), d.liquids.get("wasser")], [0, 0, { fill: 0.6, mix: 0, stir: 0 }]);
  d.sync(state("an"));
  run(0.5);
  near(d.moods.get("werk"), 0.4, "Stimmung auf halbem Weg");
  near(d.liquids.get("wasser")!.fill, 0.8, "Füllstand auf halbem Weg");
  run(1);
  near(d.moods.get("werk"), 0.8);
  near(d.changed.get("putto"), 0.5, "Verwandlung nach der Hälfte von 3 s");
  run(1.5);
  near(d.changed.get("putto"), 1);
  d.sync(state());
  run(0.5);
  near(d.changed.get("putto"), 2 / 3, "Rückweg dauert 1,5 s");
  run(0.5);
  near(d.moods.get("werk"), 0.4, "Rückweg dauert 2 s");
});

test("FA-E-31: Mit snap steht jeder Effekt sofort am Ziel", () => {
  const d = drivesOf({ do: "mood", mood: "werk", ms: 1000 }, { do: "change", change: "putto" }, { do: "liquid", liquid: "wasser", mix: 0.5, ms: 1000 });
  d.sync(state("an"), { snap: true });
  assert.deepEqual([d.moods.get("werk"), d.changed.get("putto"), d.liquids.get("wasser")], [1, 1, { fill: 0.6, mix: 0.5, stir: 0 }]);
});

test("FA-E-31: forMs geht von selbst zurück, beginnt bei einem weiteren sync nicht von vorn und läuft nach dem Laden gar nicht", () => {
  const d = drivesOf({ do: "mood", mood: "kolben", ms: 500, forMs: 4000 }), level = () => d.moods.get("kolben");
  d.sync(state(), { snap: true });
  d.sync(state("an"));
  d.update(2);
  near(level(), 1);
  d.sync(state("an", "ein-anderes")); // kommt bei jedem Flag
  d.update(2.25);
  near(level(), 0.5, "4 s nach dem Beginn, nicht nach dem zweiten sync");
  d.update(1);
  d.sync(state("an", "ein-anderes", "noch-eins"));
  d.update(1);
  near(level(), 0, "abgelaufen bleibt abgelaufen");
  d.sync(state("an"), { snap: true });
  d.update(1);
  near(level(), 0, "nach dem Betreten");
  const loaded = drivesOf({ do: "mood", mood: "kolben", ms: 500, forMs: 4000 });
  loaded.sync(state("an"), { snap: true });
  loaded.update(1);
  near(loaded.moods.get("kolben"), 0, "nach dem Laden");
  d.sync(state());
  d.sync(state("an"));
  d.update(1);
  near(level(), 1, "nach aus und an läuft es wieder");
});

const lines = (issues: Issue[]) => issues.map(formatIssue);
const { effects } = composeEffects({
  "world3d/effekte/stimmungen.json": { schemaVersion: 1, moods: { werk: {} } },
  "world3d/effekte/verwandlungen.json": { schemaVersion: 1, looks: { gold: { color: "#ffcc55", dark: "#885522", rough: 0.3, metal: 1, grain: { scale: 1, strength: 0.1 }, keep: 0.5, edge: { color: "#ff8800", strength: 4, width: 0.02 }, ragged: 0.05 } } },
});
const NODES = new Map([["brunnen", ["part:becken", "pivot:wasserstand", "emit:wunderkerze"]]]);

test("FA-E-31: Ein falscher Name ist genau ein Fehler mit Datei und Schlüssel", () => {
  const find = (fragment: object) => lines(checkEffects(compose(fragment).composed, effects, NODES)), signal = (...drives: object[]) => ({ signals: { probe: { when: { flag: "an" }, drives } } });
  assert.deepEqual(find({ mood: "werk", changes: { putto: CHANGE }, liquids: { wasser: LIQUID } }), []);
  assert.deepEqual(find({ liquids: { wasser: { ...LIQUID, second: "leuchten-gold" } }, ...signal({ do: "liquid", liquid: "wasser", mix: 1, ms: 1 }) }), []);
  assert.deepEqual(find({ mood: "wrek" }), [`${FILE} › mood: Die Stimmung „wrek“ gibt es nicht. Es gibt: neutral, werk (mood.unknown)`]);
  assert.deepEqual(find(signal({ do: "mood", mood: "nichts", ms: 1 })), [`${FILE} › signals.probe.drives[0].mood: Die Stimmung „nichts“ gibt es nicht. Es gibt: neutral, werk (mood.unknown)`]);
  for (const [fragment, at, code] of [
    [{ changes: { putto: { ...CHANGE, to: "golt" } } }, "changes.putto.to", "change.look-unknown"],
    [{ changes: { putto: { ...CHANGE, asset: "brunen" } } }, "changes.putto.asset", "change.node-missing"],
    [{ changes: { putto: { ...CHANGE, asset: undefined, node: "part:bekken" } } }, "changes.putto.node", "change.node-missing"],
    [{ changes: { putto: { ...CHANGE, from: ["emit:kerze"] } } }, "changes.putto.from[0]", "change.origin-missing"],
    [{ liquids: { wasser: { ...LIQUID, node: "pivot:wasser" } } }, "liquids.wasser.node", "liquid.node-missing"],
    [signal({ do: "change", change: "puto" }), "signals.probe.drives[0].change", "room3d.ref-missing"],
    [{ liquids: { wasser: LIQUID }, ...signal({ do: "liquid", liquid: "wasser", mix: 1, ms: 1 }) }, "signals.probe.drives[0].mix", "liquid.second-missing"],
    [signal({ do: "liquid", liquid: "wasser", fill: 1, ms: 1 }), "signals.probe.drives[0].liquid", "room3d.ref-missing"],
  ] as const) {
    const found = find(fragment);
    assert.equal(found.length, 1, found.join("\n"));
    assert.ok(found[0]!.startsWith(`${FILE} › ${at}: `) && found[0]!.endsWith(`(${code})`), found[0]);
  }
});

test("FA-E-31: effekte.json trägt nur, was das gerechnete Licht nicht ändert, und zählt deshalb nicht zu seinem Fingerabdruck", (t) => {
  const show = { signals: { probe: { when: { flag: "an" }, drives: [{ do: "mood", mood: "werk", ms: 1 }, { do: "show", node: "part:becken" }] } } };
  assert.deepEqual(compose(show).issues.map((i) => [i.code, i.path]), [["room3d.effects-only", "signals.probe.drives[1].do"]]);
  assert.deepEqual(compose({ parts: {} }).issues.map((i) => [i.code, i.path]), [["room3d.effects-only", "parts"]]);
  assert.deepEqual(compose(show, "world3d/foyer/tor.json").issues, []);
  // Heiße Luft und Schnee leuchten nicht und dürfen deshalb hier stehen, andere Emitter nicht.
  const emit = (effect: string, emitter: string) => compose({ emitters: { luft: { effect, node: "emit:wunderkerze", rate: 1, ...(effect === "heat" ? { size: [1, 1] } : {}) } }, signals: { probe: { when: { flag: "an" }, drives: [{ do: "emit", emitter }] } } }).issues.map((i) => i.path);
  assert.deepEqual(emit("heat", "luft"), []);
  assert.deepEqual(emit("embers", "luft"), ["emitters.luft.effect"]);
  assert.deepEqual(emit("heat", "wunderkerze"), ["signals.probe.drives[0].emitter"]);

  const root = fs.mkdtempSync(path.join(os.tmpdir(), "licht-"));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const write = (file: string, text = "") => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };
  for (const f of ["src/render/baked/lightFile.ts", "src/render/baked/codec.ts", "src/features/light/values.ts", "tools/licht/bake.ts"]) write(f);
  write("world3d/r/base.json", '{ "assets": [] }');
  const before = lightKey("r", { root });
  write("world3d/r/effekte.json", '{ "mood": "werk" }');
  assert.equal(lightKey("r", { root }), before);
  write("world3d/r/tor.json", "{}");
  assert.notEqual(lightKey("r", { root }), before);
});

test("FA-E-45: `covers` steht nur in effekte.json, ein unbekannter oder doppelter Knoten ist ein Fehler", () => {
  const covers = { aussicht: ["part:tag", "part:nacht"] }, nodes = new Map([["brunnen", ["part:tag", "part:nacht"]]]);
  const { composed, issues } = compose({ covers });
  assert.deepEqual([issues, composed.room.covers], [[], covers]);
  assert.deepEqual(compose({ covers }, "world3d/foyer/tor.json").issues.map((i) => [i.code, i.file, i.path]), [["room3d.effects-only", "world3d/foyer/tor.json", "covers"]]);
  const def = content.rooms.get("foyer")!.def, unknown = (list: string[]) => checkRoom(compose({ covers: { aussicht: list } }).composed, def, { nodes }).filter((i) => i.path?.startsWith("covers")).map((i) => [i.level, i.code, i.file, i.path]);
  assert.deepEqual(unknown(covers.aussicht), []);
  assert.deepEqual(unknown(["part:tag", "part:nahct"]), [["error", "room3d.node-missing", FILE, "covers.aussicht[1]"]]);
  assert.deepEqual(compose({ covers: { aussicht: ["part:tag", "part:tag"] } }).issues.map((i) => [i.code, i.path]), [["room3d.invalid", "covers.aussicht"]]);
});

test("FA-E-31: `look.picture` stellt nur das fertige Bild ein und zählt nicht zum Fingerabdruck des Lichts, alles andere in lights.json schon", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "licht-"));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const write = (file: string, text = "") => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };
  for (const f of ["src/render/baked/lightFile.ts", "src/render/baked/codec.ts", "src/features/light/values.ts", "tools/licht/bake.ts"]) write(f);
  write("world3d/r/base.json", '{ "assets": [] }');
  const key = (bloom: number, intensity: number, lamp = 1) => { write("world3d/r/lights.json", JSON.stringify({ look: { ambient: { intensity }, picture: { bloom } }, lights: { a: { intensity: lamp } } })); return lightKey("r", { root }); };
  const before = key(0.2, 1);
  assert.equal(key(0.4, 1), before);
  assert.notEqual(key(0.2, 2), before);
  assert.notEqual(key(0.2, 1, 2), before);

  // Ändern sich die Werte während des Laufs, gilt der Schlüssel vom Anfang, und der Raum fällt auf.
  key(0.2, 1);
  const held = holdKeys(["r"], { root });
  assert.deepEqual([held.key("r"), held.changed("r")], [before, false]);
  key(0.9, 1);
  assert.equal(held.changed("r"), false);
  key(0.2, 2);
  assert.deepEqual([held.key("r"), held.changed("r")], [before, true]);
});

test("FA-E-31: Stimmungen: Grenzen des Schwankens, vergebene Namen und Regeln werden geprüft", () => {
  const codes = (json: object, file = "stimmungen") => composeEffects({ [`world3d/effekte/${file}.json`]: { schemaVersion: 1, ...json } }).issues.map((i) => `${i.path}: ${i.code}`);
  assert.deepEqual(codes({ moods: { wild: { sway: { roll: 5, drift: 0.1, zoom: 0, sec: 6 } } } }), ["moods.wild.sway.roll: room3d.invalid"]);
  assert.deepEqual(codes({ moods: { neutral: {} } }), ["moods: room3d.invalid"]);
  assert.deepEqual(codes({ moods: {}, rules: [{ mood: "warnung", when: { flag: "an" }, ms: 1 }] }), ["rules[0].mood: mood.unknown"]);
  assert.deepEqual(codes({}, "stimmung"), ["undefined: effects.file-unknown"]);
});

test("FA-E-31: Verwandlung: Die Prüfung nennt, was an dem Asset bleibt, wie es ist", () => {
  const { room } = compose({ changes: { putto: CHANGE } }).composed;
  assert.deepEqual(unchanged(room, new Map([["brunnen", ["stein", "glas", "gold", "kupfer", "leuchten-violett"]]])), ["foyer/putto verwandelt glas, gold, leuchten-violett nicht"]);
  assert.deepEqual(unchanged(room, new Map([["brunnen", ["stein"]]])), []);
});

const SNOW = { effect: "snow", node: "emit:schnee", rate: 2, area: [[40, 140], [2760, 2800]], top: 7, wind: [0.08, 0] };
test("FA-E-60: Schnee steht nur in effekte.json, und jedes falsche Feld ist genau ein Fehler", () => {
  const issues = (over: object, file = FILE) => compose({ emitters: { schnee: { ...SNOW, ...over } } }, file).issues.map((i) => [i.code, i.path]);
  assert.deepEqual(issues({}), []);
  assert.deepEqual(issues({ bottom: 1, wind: undefined }), []);
  assert.deepEqual(issues({}, "world3d/foyer/emitters.json"), [["room3d.effects-only", "emitters.schnee.effect"]]);
  for (const over of [
    { area: undefined }, { top: undefined }, { area: [[2760, 140], [40, 2800]] }, { area: [[40, 140], [2760, 140]] }, { bottom: 7 }, { wind: [0.5, 0.5] }, { rate: 0 }, { rate: 13, area: [[0, 0], [200, 200]] }, { rate: 12, top: 20 },
    { phase: "takt" }, { effect: "dust" }, { effect: "heat", area: undefined, top: undefined, wind: undefined },
  ]) assert.deepEqual(issues(over, "effect" in over && over.effect === "dust" ? "world3d/foyer/emitters.json" : FILE).map(([code]) => code), ["room3d.invalid"], JSON.stringify(over));
  const [tooMany] = compose({ emitters: { schnee: { ...SNOW, rate: 12, top: 20 } } }, FILE).issues;
  assert.match(tooMany!.message, new RegExp(`mehrere Einträge teilen.* ${String(EDGE.side).replace(".", ",")} m überlappen`));
});

test("FA-E-82: `figures` steht nur an `snow` und liegt zwischen 0 und 1, sonst genau ein Fehler", () => {
  const codes = (over: object) => compose({ emitters: { schnee: { ...SNOW, ...over } } }, FILE).issues.map((i) => i.code);
  for (const figures of [0, 0.5, 1]) assert.deepEqual(codes({ figures }), []);
  for (const over of [{ figures: 1.1 }, { figures: -0.1 }, { effect: "heat", size: [1, 1], area: undefined, top: undefined, wind: undefined, figures: 0.5 }]) assert.deepEqual(codes(over), ["room3d.invalid"], JSON.stringify(over));
});

test("FA-E-60: Schnee ändert den Fingerabdruck des gerechneten Lichts nicht", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "licht-"));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const write = (file: string, value: object | string = "") => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), typeof value === "string" ? value : JSON.stringify(value)); };
  for (const f of ["src/render/baked/lightFile.ts", "src/render/baked/codec.ts", "src/features/light/values.ts", "tools/licht/bake.ts"]) write(f);
  write("world3d/r/base.json", { assets: [] });
  const before = lightKey("r", { root });
  write("world3d/r/effekte.json", { emitters: { schnee: SNOW } });
  assert.equal(lightKey("r", { root }), before);
});
