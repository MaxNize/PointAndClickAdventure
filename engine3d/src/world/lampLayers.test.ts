// Schichten im gebackenen Licht: `grund` und `ruhe` benutzt die Engine selbst. Heißt die Schicht einer Lampe so, landet ihr Licht im
// Grundlicht: Kein Signal schaltet es mehr einzeln, und eine Farbwelt färbt es nach der falschen Rolle.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const OWN = ["grund", "ruhe"];

test("FA-E-34: Keine Lampe gibt ihrer Schicht einen Namen, den die Engine selbst benutzt, in keinem Spiel", () => {
  const layers = Object.entries(GAMES).flatMap(([game, dir]) => [...loadGame(dir).worlds].flatMap(([room, { lights = {} }]) => Object.entries(lights).flatMap(([lamp, l]) => ("layer" in l && l.layer ? [{ name: `${game}, ${room}, ${lamp}`, layer: l.layer }] : []))));
  assert.ok(layers.length > 50, `nur ${layers.length} Schichten`);
  assert.deepEqual(layers.filter(({ layer }) => OWN.includes(layer)), []);
});
