// Tests zum Werkzeug „Werte“ des Testraums (FA-DEV-22): Form der Einstellung `w.werte`, derive-Schritt (wirkt,
// Original unberührt, memoisiert, falsche Form wirkungslos), Setzen und Zurücksetzen, Aufräumen nach dem Speichern und
// die Schrittweite der Laufanimation.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../../../../../core/content/load.ts";
import { DEFAULT_DEPTH, emptySetup, setTool } from "../../../../setup/setup.ts";
import { stepOf } from "./schritt.ts";
import {
  cleanSetting, createDerive, countValues, durationAllowed, LIMITS, minDuration, overrideOf, parseInput, parseSetting, pruneSaved, setDuration, setField, unsaved, withOverride,
} from "./werte.ts";

const anim = (duration) => ({ loop: true, duration, views: {} });
const entry = (extra = {}) => ({
  def: { id: "figur-a", name: "A", height: 300, speed: 300 },
  animations: { walk: anim(0.8), idle: anim(2) },
  file: "content/characters/figur-a/character.json",
  ...extra,
});
const contentWith = (characters) => ({ ...emptyContentIndex(), characters: new Map(Object.entries(characters)) });
const setupWith = (value) => setTool("werte", value)(emptySetup("figur-a"));

test("FA-DEV-22: derive rechnet height, speed und duration ein, das Original bleibt unberührt", () => {
  const a = entry();
  const content = contentWith({ "figur-a": a, "figur-b": entry() });
  const before = JSON.stringify([...content.characters]);
  const out = createDerive()(content, setupWith({ "figur-a": { height: 360, speed: 600, duration: { walk: 0.5 } } }));
  const shown = out.characters.get("figur-a");
  assert.equal(shown.def.height, 360);
  assert.equal(shown.def.speed, 600);
  assert.equal(shown.animations.walk.duration, 0.5);
  assert.equal(shown.animations.idle, a.animations.idle, "andere Animationen unverändert");
  assert.equal(out.characters.get("figur-b"), content.characters.get("figur-b"), "andere Figuren dieselben");
  assert.equal(JSON.stringify([...content.characters]), before, "Grundinhalt unverändert");
  assert.notEqual(out.characters, content.characters);
});

test("FA-DEV-22: derive ohne oder mit falscher Einstellung liefert den Inhalt selbst", () => {
  const content = contentWith({ "figur-a": entry() });
  const derive = createDerive();
  assert.equal(derive(content, emptySetup("figur-a")), content);
  for (const bad of [42, [], { "figur-a": { speed: -1 } }, { "figur-a": { speed: 0 } }, { "figur-a": { mass: 2 } },
    { "figur-a": { duration: { walk: "1" } } }, { "Figur A": { speed: 2 } }, { "figur-a": null }]) {
    assert.equal(parseSetting(bad).ok, false, JSON.stringify(bad));
    assert.equal(derive(content, setupWith(bad)), content, JSON.stringify(bad));
  }
  assert.equal(parseSetting(undefined).ok, true);
  assert.equal(parseSetting({ "figur-a": { speed: 2.5, duration: { walk: 1 } } }).ok, true);
});

test("FA-DEV-22: derive ist memoisiert, unbekannte Figuren und Animationen fallen weg, ohne animations.json nur height/speed", () => {
  const content = contentWith({ "figur-a": entry(), "figur-c": entry({ animations: undefined }) });
  const derive = createDerive();
  const setup = setupWith({ "figur-a": { speed: 600 } });
  assert.equal(derive(content, setup).characters, derive(content, setupWith({ "figur-a": { speed: 600 } })).characters);
  assert.equal(derive(content, setupWith({ "figur-x": { speed: 600 } })), content);
  const out = derive(content, setupWith({ "figur-a": { duration: { fliegen: 1 } }, "figur-c": { speed: 450, duration: { walk: 1 } } }));
  assert.deepEqual(Object.keys(out.characters.get("figur-a").animations), ["walk", "idle"]);
  assert.equal(out.characters.get("figur-c").def.speed, 450);
  assert.equal(out.characters.get("figur-c").animations, undefined);
});

test("FA-DEV-22: Setzen, Zurücksetzen je Wert und gesamt, gleich dem Original heißt zurückgesetzt", () => {
  const a = entry();
  let s = setField({}, a, "figur-a", "speed", 600);
  s = setDuration(s, a, "figur-a", "walk", 0.4);
  assert.deepEqual(s, { "figur-a": { speed: 600, duration: { walk: 0.4 } } });
  assert.equal(countValues(s["figur-a"]), 2);
  assert.deepEqual(setField(s, a, "figur-a", "speed", 300), { "figur-a": { duration: { walk: 0.4 } } });
  assert.deepEqual(setDuration(s, a, "figur-a", "walk", undefined), { "figur-a": { speed: 600 } });
  assert.equal(setDuration(setField(s, a, "figur-a", "speed", undefined), a, "figur-a", "walk", 0.8), undefined);
  assert.equal(withOverride(s, "figur-a", undefined), undefined);
});

test("FA-DEV-22: Eingaben nur als Dezimalzahl größer 0 bis zur Obergrenze, auch mit Komma", () => {
  assert.equal(parseInput("600", 5000), 600);
  assert.equal(parseInput(" 0,75 ", 60), 0.75);
  assert.equal(parseInput(".5", 60), 0.5);
  assert.equal(parseInput("5000", LIMITS.speed), 5000);
  for (const bad of ["", "0", "-3", "abc", "Infinity", "1e999", "NaN", "0x10", "0b11", "1e3", "1E2", "+5", "1.2.3", "1,5,0"])
    assert.equal(parseInput(bad, 5000), undefined, bad);
  assert.equal(parseInput("5000.5", LIMITS.speed), undefined, "über der Obergrenze");
  assert.equal(parseInput("2161", LIMITS.height), undefined);
  assert.equal(parseInput("61", LIMITS.duration), undefined);
});

test("FA-DEV-22: Nach dem Hot Reload fallen gespeicherte Werte aus der Einstellung, ungespeicherte bleiben", () => {
  const s = { "figur-a": { speed: 600, height: 360, duration: { walk: 0.4 } } };
  const same = contentWith({ "figur-a": entry() });
  assert.equal(pruneSaved(s, same.characters), s, "nichts gespeichert: dieselbe Referenz");
  const saved = contentWith({ "figur-a": entry({ def: { ...entry().def, speed: 600 }, animations: { walk: anim(0.4) } }) });
  assert.deepEqual(pruneSaved(s, saved.characters), { "figur-a": { height: 360 } });
  const all = contentWith({ "figur-a": entry({ def: { ...entry().def, speed: 600, height: 360 }, animations: { walk: anim(0.4) } }) });
  assert.equal(pruneSaved(s, all.characters), undefined);
  assert.deepEqual(unsaved({ speed: 300, duration: { walk: 0.4, fliegen: 1 } }, entry()), { duration: { walk: 0.4 } });
});

test("FA-DEV-22: Schrittweite = speed × Tiefenskalierung × duration der Laufanimation", () => {
  const depth = DEFAULT_DEPTH; // fern y 600 Skala 0,5, nah y 1040 Skala 1
  assert.deepEqual(stepOf(entry(), depth, 1040), { speed: 300, scale: 1, duration: 0.8, length: 240, unscaled: 240 });
  assert.equal(stepOf(entry(), depth, 600).length, 120);
  assert.equal(stepOf(entry(), depth, 820).length, 300 * 0.75 * 0.8);
  assert.equal(stepOf(entry({ animations: { idle: anim(2) } }), depth, 900), undefined);
  assert.equal(stepOf(entry({ animations: undefined }), depth, 900), undefined);
});

test("FA-DEV-22: duration nicht kürzer als der letzte Keyframe (sonst animation.keyframes-invalid), derive lässt sie weg", () => {
  const track = (...ts) => ({ part: "kopf", keyframes: ts.map((t) => ({ t })) });
  const walk = { loop: true, duration: 1, views: { side: { tracks: [track(0, 0.6), track(0, 0.9)] }, front: { tracks: [track(0.2)] } } };
  const a = entry({ animations: { walk } });
  assert.equal(minDuration(walk), 0.9);
  assert.equal(durationAllowed(a, "walk", 0.9), true);
  assert.equal(durationAllowed(a, "walk", 0.8), false);
  assert.equal(durationAllowed(a, "fliegen", 5), false);
  const out = createDerive()(contentWith({ "figur-a": a }), setupWith({ "figur-a": { duration: { walk: 0.5 } } }));
  assert.equal(out.characters.get("figur-a").animations.walk.duration, 1);
  assert.deepEqual(unsaved({ duration: { walk: 0.5 } }, a), { duration: {} });
});

test("FA-DEV-22: Schlüssel aus dem Prototyp (constructor, __proto__) wirken nicht und stürzen nicht ab", () => {
  const content = contentWith({ "figur-a": entry() });
  const derive = createDerive();
  const ctor = { "figur-a": { duration: { constructor: 1, walk: 1 } } };
  assert.equal(parseSetting(ctor).ok, true, "gültige ID");
  const out = derive(content, setupWith(ctor));
  assert.equal(out.characters.get("figur-a").animations.walk.duration, 1);
  assert.equal(Object.hasOwn(out.characters.get("figur-a").animations, "constructor"), false);
  assert.equal(durationAllowed(entry(), "constructor", 1), false);
  assert.equal(durationAllowed(entry(), "toString", 1), false);
  assert.deepEqual(unsaved(ctor["figur-a"], entry()), { duration: { walk: 1 } });
  assert.deepEqual(setDuration({}, entry(), "figur-a", "constructor", 1), { "figur-a": { duration: { constructor: 1 } } });
  assert.deepEqual(overrideOf({}, "constructor"), {});
  assert.deepEqual(setField({}, entry(), "constructor", "speed", 2), { constructor: { speed: 2 } });
  for (const raw of ['{"__proto__":{"speed":2}}', '{"figur-a":{"duration":{"__proto__":1}}}', '{"figur-a":{"__proto__":{}}}'])
    assert.equal(parseSetting(JSON.parse(raw)).ok, false, raw);
});

test("FA-DEV-22: Einstellung mit Werten über der Obergrenze ist ungültig", () => {
  assert.equal(parseSetting({ "figur-a": { speed: LIMITS.speed } }).ok, true);
  assert.equal(parseSetting({ "figur-a": { speed: LIMITS.speed + 1 } }).ok, false);
  assert.equal(parseSetting({ "figur-a": { height: LIMITS.height + 1 } }).ok, false);
  assert.equal(parseSetting({ "figur-a": { duration: { walk: LIMITS.duration + 1 } } }).ok, false);
});

test("FA-DEV-22: Einstellung gegen den Inhalt: falsche Form fällt ganz weg, unbekannte Animationen einzeln, beides gemeldet", () => {
  const { characters } = contentWith({ "figur-a": entry() });
  const ok = { "figur-a": { speed: 600, duration: { walk: 1 } }, "figur-x": { duration: { fliegen: 1 } } };
  assert.deepEqual(cleanSetting(ok, characters), { setting: ok }, "unbekannte Figur bleibt (Hot Reload)");
  assert.deepEqual(cleanSetting(undefined, characters), { setting: {} });
  const ctor = cleanSetting({ "figur-a": { speed: 600, duration: { constructor: 1, walk: 1 } } }, characters);
  assert.deepEqual(ctor.setting, { "figur-a": { speed: 600, duration: { walk: 1 } } });
  assert.match(ctor.problem, /unbekannte Animation „constructor“ bei figur-a/);
  const only = cleanSetting({ "figur-a": { duration: { constructor: 1 } } }, characters);
  assert.equal(only.setting, undefined);
  assert.ok(only.problem);
  const proto = cleanSetting(JSON.parse('{"__proto__":{"speed":2}}'), characters);
  assert.equal(proto.setting, undefined);
  assert.match(proto.problem, /Form ungültig/);
});
