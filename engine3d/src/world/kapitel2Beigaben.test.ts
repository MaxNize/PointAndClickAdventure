// Die Dinge, die Kapitel 2 in die Räume des Grundspiels stellt: Wer einen Grundriss mit Graukasten anlegt, braucht dazu ein Modell. Fehlt es,
// steht im fertigen Raum ein grauer Klotz, und keine andere Prüfung sagt es.
import assert from "node:assert/strict";
import test from "node:test";
import { CARD } from "../../assets-src/zimmer-karte/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { greyExtras } from "./greyExtras.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel2);
/** Fertige Räume, dazu die Dinge, die dort noch als Graukasten stehen dürfen */
const ROOMS: Readonly<Record<string, readonly string[]>> = { zimmer: [] };

for (const [room, open] of Object.entries(ROOMS)) test(`FA-E-32: Im Raum „${room}“ steht kein Ding aus Kapitel 2 als Graukasten`, () => {
  assert.deepEqual(greyExtras(game, room), [...open].sort());
});

test("FA-E-32: Auf der Karte im Zimmer steht, was Vita von ihr vorliest", () => {
  const [first] = game.content.cutscenes.get("s4w20-karte")!.steps, [name, ...lines] = CARD;
  assert.ok(first?.type === "say");
  assert.equal(first.text, `„${name}. ${lines.join(" ")}“`);
});
