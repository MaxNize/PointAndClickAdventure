import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { BLOCKS, renderBlock } from "../../features/sound/blocks/index.ts";
import { peakOf } from "../../features/sound/dsp.ts";
import { loudness } from "../../features/sound/store.ts";
import type { SavedOffer } from "../../world/gameExtras.ts";
import { named } from "./credits.ts";
import { answerTo, backOf, entriesOf, firstOf, landing, stepOf, type Offer } from "./entries.ts";
import { PROBE, SWITCHES } from "./sound.ts";
import { advance, cools, ease, fades, shadowMatrix, shares } from "./horizon/light.ts";
import { LEAVE } from "../loading/pace.ts";
import { zooms } from "./horizon/rays.ts";

const words = (offer: Offer = {}) => entriesOf("start", offer).map((e) => e.label), acts = (offer: Offer) => entriesOf("start", offer).map((e) => e.act);
const stand: SavedOffer = { chapter: "Prolog", place: "Zimmer", resume() {}, fresh() {} }, broken: SavedOffer = { problem: "beschädigt", fresh() {} };

test("FA-E-57, FA-E-80: „Fortsetzen“ steht nur mit einem Spielstand im Menü, dann vorn mit Kapitel und Ort", () => {
  assert.deepEqual(words(), ["Neues Spiel", "Einstellungen"]);
  assert.deepEqual(words({ saved: stand }), ["Fortsetzen", "Neues Spiel", "Einstellungen"]);
  assert.equal(entriesOf("start", { saved: stand })[0]!.hint, "Prolog, Zimmer");
  // Am Anfang eines Kapitels heißt der Ort wie das Kapitel (FA-E-94), der Name steht nur einmal da.
  assert.equal(entriesOf("start", { saved: { ...stand, place: "Prolog" } })[0]!.hint, "Prolog");
});

test("FA-E-57: Ein neues Spiel fragt nach, wenn es einen Stand ersetzt, und der harmlose Punkt steht vorn", () => {
  assert.deepEqual([acts({})[0], acts({ saved: stand })[1], acts({ saved: broken })[0]], ["beginnen", "neu", "frisch"]);
  assert.deepEqual(entriesOf("neu", { saved: stand }).map((e) => [e.act, e.testid]), [["start", "fresh-cancel"], ["frisch", "fresh-confirm"]]);
  assert.equal(firstOf(entriesOf("start", { saved: stand }), "neu"), 1, "nach „Abbrechen“ liegt der Fokus wieder auf „Neues Spiel“");
});

test("FA-E-59, FA-E-80: „Laden“ steht im Hauptmenü, sobald es außer dem automatischen weitere Stände gibt, nie vor „Fortsetzen“", () => {
  assert.deepEqual(words({ saved: stand, load: true }), ["Fortsetzen", "Neues Spiel", "Laden", "Einstellungen"]);
  assert.deepEqual([words({ saved: broken, load: true }), words({ load: true })], [["Neues Spiel", "Laden", "Einstellungen"], ["Neues Spiel", "Laden", "Einstellungen"]], "ein kaputter Stand versperrt die anderen nicht");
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

test("FA-E-40: Nach einem Klick ins Leere gelten Pfeile, Esc und Eingabetaste weiter", () => {
  const menu = { view: "einstellungen", at: 1, count: 3, lost: true } as const;
  assert.deepEqual(["ArrowRight", "Escape", "Enter", " ", "a"].map((k) => answerTo(k, menu)), [{ to: 2 }, { back: "start" }, { run: 1 }, { run: 1 }, undefined]);
  assert.equal(answerTo("Enter", { ...menu, lost: false }), undefined, "sonst drückt der Knopf mit dem Fokus sich selbst");
  assert.equal(answerTo("ArrowLeft", { ...menu, view: "ton" }), undefined, "die Pfeile stellen die Lautstärke");
});

test("FA-E-40: Bei „Bewegung verringern“ wandert das Licht nicht, geht aber ruhig auf und unter", () => {
  const now = { x: -0.3, power: 1 }, goal = { x: 0.2, power: 0 };
  assert.equal(advance(now, goal, 1 / 60, 1, true), false);
  assert.equal(now.x, 0.2);
  assert.ok(now.power > 0.9 && now.power < 1, `nach einem Bild ${now.power}`);
  let frames = 1; while (!advance(now, goal, 1 / 60, 1, true)) frames++;
  assert.ok(frames > 60, `${frames} Bilder bis zur Nacht`);
});

test("FA-E-40: Bei „Bewegung verringern“ wachsen weder die Linie des Titels noch die unter den Punkten", () => {
  const css = (file: string) => fs.readFileSync(new URL(file, import.meta.url), "utf8"), menu = css("./menu.css"), all = menu + css("./graphics.css") + css("./horizon/horizon.css") + css("./horizon/sky.css") + css("../loading/loading.css") + css("../loading/edge.css");
  assert.ok(!/:is\([^)]*::/.test(all), "Pseudoelemente sind in :is() ungültig, die ganze Regel fiele weg");
  const weight = (selector: string) => (selector.match(/\.[\w-]+|\[[^\]]+\]/g) ?? []).length, still = /([^{}\n]*data-calm[^{}\n]*\.load__line) \{ transition-duration: 0\.01s/.exec(menu)?.[1] ?? "", grows = /([^{}\n]*\.load__line) \{[^}]*--grow/.exec(all)?.[1] ?? "";
  assert.ok(still && grows && weight(still) > weight(grows), `„${still}“ gegen „${grows}“`);
});

test("FA-E-40: Der Probeton des Reglers ist so laut wie die Räume des Spiels und übersteuert nie", () => {
  const { channels, rate } = renderBlock(PROBE.block), tone = channels[0]!, part = Math.round(rate * 0.4), at = (volume: number) => PROBE.gain * loudness({ muted: false, volume });
  const loudest = Math.max(...Array.from({ length: Math.floor((tone.length - part) / 480) }, (_, i) => Math.sqrt(tone.subarray(i * 480, i * 480 + part).reduce((sum, v) => sum + v * v, 0) / part)));
  const level = 20 * Math.log10(loudest * at(0.7));
  assert.ok(level > -31 && level < -23, `${level.toFixed(1)} dB, die Räume liegen zwischen -30 und -23`);
  assert.ok(peakOf(channels) * at(1) < 0.7, "unter der Begrenzung des Mischpults");
});

test("FA-E-40: Der leuchtende Name weicht erst, wenn das Gold der Flanken da ist, und ist fort, bevor der Raum abgeräumt wird", () => {
  assert.deepEqual([0, 0.3, 0.8, 1].map(fades), [0, 0, 1, 1]);
  for (let p = 0; p <= 1; p += 0.01) assert.ok(1 - fades(p) + p > 0.72, `bei ${p.toFixed(2)} wäre der Name stumpf`);
  assert.equal(cools(0), 0, "beim Laden leuchtet er weiß");
  for (let p = 0; p <= 1; p += 0.01) assert.ok(fades(p) === 0 || cools(p) === 1, `bei ${p.toFixed(2)} wäre er grau statt golden`);
  const RISE = 2.6;
  assert.equal(fades(ease(0, 1, LEAVE.fade / 1000, RISE * 1.6)), 1, "auch die langsamere Uhr des Lichts ist dann so weit");
});

test("FA-E-40: Einstellungen beginnen bei „Grafik“, die Rückfrage bei „Abbrechen“, und zurück steht man, wo man war", () => {
  const offer: Offer = { saved: stand, sound: true }, at = (next: "start" | "neu" | "einstellungen" | "ton", from: "start" | "neu" | "einstellungen" | "ton") => { const list = entriesOf(next, offer); return list[landing(next, from, list)]!.label; };
  assert.deepEqual([at("einstellungen", "start"), at("neu", "start"), at("start", "einstellungen"), at("start", "neu"), at("einstellungen", "ton")], ["Grafik", "Abbrechen", "Einstellungen", "Neues Spiel", "Ton"]);
});
