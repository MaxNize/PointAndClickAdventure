import assert from "node:assert/strict";
import { test } from "node:test";
import { entriesOf, firstOf, stepOf } from "./entries.ts";
import { shadowMatrix, shares } from "./horizon/light.ts";
import { zooms } from "./horizon/rays.ts";
import type { Saved } from "./types.ts";

const words = (saved?: Saved) => entriesOf("start", saved).map((e) => e.label), stand: Saved = { chapter: "Prolog", place: "Zimmer", resume() {} };

test("FA-E-40: „Fortsetzen“ steht nur mit einem Spielstand im Menü, dann vorn", () => {
  assert.deepEqual(words(), ["Neues Spiel", "Einstellungen", "Mitwirkende"]);
  assert.deepEqual(words(stand), ["Fortsetzen", "Neues Spiel", "Einstellungen", "Mitwirkende"]);
  assert.equal(entriesOf("start", stand)[0]!.hint, "Prolog, Zimmer");
});

test("FA-E-40: Pfeiltasten laufen im Kreis, zurück landet man beim Punkt, von dem man kam", () => {
  assert.equal(stepOf("ArrowRight", 2, 3), 0);
  assert.equal(stepOf("ArrowUp", 0, 3), 2);
  assert.equal(stepOf("a", 0, 3), undefined);
  assert.equal(firstOf(entriesOf("start"), "mitwirkende"), 2);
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
