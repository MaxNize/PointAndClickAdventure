import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { BLOCKS } from "../../features/sound/blocks/index.ts";
import type { SavedOffer } from "../../world/gameExtras.ts";
import { named } from "./credits.ts";
import { backOf, entriesOf, firstOf, stepOf, type Offer } from "./entries.ts";
import { PROBE, SWITCHES } from "./sound.ts";
import { shadowMatrix, shares } from "./horizon/light.ts";
import { zooms } from "./horizon/rays.ts";

const words = (offer: Offer = {}) => entriesOf("start", offer).map((e) => e.label), acts = (offer: Offer) => entriesOf("start", offer).map((e) => e.act);
const stand: SavedOffer = { chapter: "Prolog", place: "Zimmer", resume() {}, fresh() {} }, broken: SavedOffer = { problem: "beschädigt", fresh() {} };

test("FA-E-57: „Fortsetzen“ steht nur mit einem Spielstand im Menü, dann vorn mit Kapitel und Ort", () => {
  assert.deepEqual(words(), ["Neues Spiel", "Einstellungen"]);
  assert.deepEqual(words({ saved: stand }), ["Fortsetzen", "Neues Spiel", "Einstellungen"]);
  assert.equal(entriesOf("start", { saved: stand })[0]!.hint, "Prolog, Zimmer");
});

test("FA-E-57: Ein neues Spiel fragt nach, wenn es einen Stand ersetzt, und der harmlose Punkt steht vorn", () => {
  assert.deepEqual([acts({})[0], acts({ saved: stand })[1], acts({ saved: broken })[0]], ["beginnen", "neu", "frisch"]);
  assert.deepEqual(entriesOf("neu", { saved: stand }).map((e) => [e.act, e.testid]), [["start", "fresh-cancel"], ["frisch", "fresh-confirm"]]);
  assert.equal(firstOf(entriesOf("start", { saved: stand }), "neu"), 1, "nach „Abbrechen“ liegt der Fokus wieder auf „Neues Spiel“");
});

test("FA-E-57: Ist das neue Spiel schon bestätigt, bleibt „Beginnen“. Nach einer Störung hilft mit einem Stand nur das neue Spiel", () => {
  assert.deepEqual(words({ chosen: true }), ["Beginnen"]);
  assert.deepEqual([words({ failed: true }), words({ failed: true, saved: stand }), words({ failed: true, saved: broken })], [[], ["Neues Spiel"], ["Neues Spiel"]]);
  assert.deepEqual(words({ chosen: true, saved: broken }), ["Neues Spiel", "Einstellungen"], "sonst läse niemand den Grund");
});

test("FA-E-40: „Mitwirkende“ erscheint erst mit Namen, „Ton“ erst, wenn er sich stellen lässt", () => {
  assert.deepEqual(named([["Bild", []], ["Klang", ["A. Beispiel"]]]), [["Klang", ["A. Beispiel"]]]);
  assert.deepEqual([words({ credits: false }).includes("Mitwirkende"), words({ credits: true }).at(-1)], [false, "Mitwirkende"]);
  assert.deepEqual([false, true].map((sound) => entriesOf("einstellungen", { sound }).map((e) => e.label)), [["Grafik", "Zurück"], ["Grafik", "Ton", "Zurück"]]);
});

test("FA-E-40: Kein Schalter für Musik, solange kein Raum des Hauptspiels welche hat. Der Probeton ist ein vorhandener Klang", () => {
  const music = ["hauptspiel", "kapitel1"].flatMap((game) => fs.globSync(`${game}/world3d/*/sounds.json`)).flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/"sound":\s*"([^"]+)"/g)].map((m) => m[1]!)).filter((key) => BLOCKS[key]?.kind === "music");
  assert.equal(SWITCHES.some((s) => s.key === "music"), music.length > 0, music.join(", "));
  assert.ok(PROBE.block in BLOCKS);
});

test("FA-E-40: Pfeiltasten laufen im Kreis, Esc führt eine Ansicht zurück", () => {
  assert.equal(stepOf("ArrowRight", 2, 3), 0);
  assert.equal(stepOf("ArrowUp", 0, 3), 2);
  assert.equal(stepOf("a", 0, 3), undefined);
  assert.deepEqual([backOf("ton"), backOf("neu"), backOf("start")], ["einstellungen", "start", undefined]);
});

test("FA-E-40: Der Schatten hängt an der Grundlinie, zeigt vom Licht weg und läuft aus dem Bild", () => {
  const frame = { width: 1152, cap: 104, ground: 275 };
  const fall = (x: number, up: number, light: number) => { const [, , , , b, e, , h] = shadowMatrix({ x: light, power: 1 }, frame).slice(9, -1).split(",").map(Number) as number[], w = 1 - h! * up; return [(x - b! * up) / w, (-e! * up) / w]; };
  assert.deepEqual(fall(100, 0, 0.3).map(Math.round), [100, 0]);
  assert.ok(fall(0, 104, 0.3)[0]! < 0 && fall(0, 104, -0.3)[0]! > 0);
  assert.ok(fall(0, 104, 0)[1]! > frame.ground);
});

test("FA-E-40: Ohne Licht leuchtet keine Flanke, und Buchstaben beiderseits fangen es auf der zugewandten Seite", () => {
  assert.deepEqual(shares({ x: 0, power: 0 }, 0.2), { left: 0, right: 0, below: 0 });
  assert.ok(shares({ x: 0, power: 1 }, 0.2).left > 0.3 && shares({ x: 0, power: 1 }, 0.2).right === 0);
});

test("FA-E-40: Die Lichtbahnen tragen bis zur vollen Reichweite, und jeder Durchgang verdoppelt den Abstand der Abzüge", () => {
  const steps = zooms(7.5, 8).map(Math.log);
  assert.ok(Math.abs(steps.reduce((sum, v) => sum + v, 0) - Math.log(7.5)) < 1e-9);
  assert.ok(steps.slice(1).every((v, i) => Math.abs(v / steps[i]! - 2) < 1e-9));
});
