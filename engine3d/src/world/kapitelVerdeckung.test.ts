// Klickziele der Kapitel 1 bis 3 liegen frei (kapitelVerdeckung.ts).
import assert from "node:assert/strict";
import test from "node:test";
import type { Mesh } from "three/webgpu";
import { body, covered, FIGURE, scenesOf, type Scene, type Spot } from "./kapitelVerdeckung.ts";

/** Was verdeckt sein darf, mit Grund. Kommt es nicht mehr vor, fällt der Test auf: Dann gehört der Eintrag weg. */
const ALLOWED = {
  kapitel1: {
    "pruefungssaal: hotspot-zinnfigur": "Gloria steht hinter dem Tisch. Frei läge die Figur erst einen halben Meter weiter, dort zielt die Kamera der Prüfung nicht mehr hin",
  },
  kapitel2: Object.fromEntries([1, 2, 4].map((n) => [`wachgang: hotspot-fackel-${n}`, "Eine Wache steht nur dort, solange sie die Fackel wieder anzündet"])),
  kapitel3: {},
} satisfies Record<string, Record<string, string>>;
/** So viele Szenen muss der Test mindestens sehen, sonst prüft er nichts mehr. */
const SCENES = { kapitel1: 40, kapitel2: 70, kapitel3: 40 };

for (const [id, chapter] of [["FA-E-66", "kapitel1"], ["FA-E-83", "kapitel2"], ["FA-E-86", "kapitel3"]] as const) test(`${id}: In keiner Szene von ${chapter} liegt ein Klickziel hinter Figuren oder anderen Klickzielen, außer den genannten`, () => {
  // Die Plätze im Festsaal prüft kapitel1Fest.test.ts.
  const all = scenesOf(chapter).filter(({ key }) => !key.startsWith("festsaal ")), allowed = Object.keys(ALLOWED[chapter]), found = all.flatMap(covered), nameOf = (line: string) => line.replace(/ \(.*?\)/, "").replace(/ \d+ %$/, "");
  assert.ok(all.length >= SCENES[chapter], `nur ${all.length} Szenen`);
  assert.deepEqual(found.filter((line) => !allowed.includes(nameOf(line))), []);
  assert.deepEqual(allowed.filter((name) => !found.some((line) => nameOf(line) === name)), [], "Ausnahme ohne Fall");
});

test("FA-E-86: Ein Klickziel hinter einer Figur oder einem größeren Kasten fällt auf", () => {
  const { world } = scenesOf("kapitel3").find(({ key }) => key.startsWith("rampe"))!, small = body("klein", [0.4, 0.4, 0.4], [3.5, 0.3, 1]), spots = new Map<string, Spot>([["klein", [700, 900]]]);
  const found = (more: Partial<Scene>) => covered({ key: "probe", world, boxes: [small], figures: [], spots, ...more }).length;
  const wall = body("wand", [3, 3, 0.1], [3.5, 1.5, 3]);
  assert.deepEqual([found({}), found({ boxes: [small, wall] }), found({ figures: [body("figur", FIGURE, [3.5, 0.85, 1.6])] })], [0, 1, 1]);
});
