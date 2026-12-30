// Die Dinge aus Kapitel 3: Lesbar ist auf ihnen nur, was der Text im Spiel nennt, und wo ein Raum fertig ist, steht keines mehr als grauer Klotz.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { STATIONS } from "../../assets-src/korridor-karte/plan.ts";
import { NAME } from "../../assets-src/plakette/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { greyExtras, hasModel, looseBodies } from "./greyExtras.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), { content } = game;
/** Räume, in denen die Dinge aus Kapitel 3 fertig sind */
const ROOMS = ["korridor"];

for (const room of ROOMS) test(`FA-E-32: Im Raum „${room}“ steht kein Ding aus Kapitel 3 als Graukasten`, () => {
  assert.deepEqual(greyExtras(game, room), []);
});

for (const room of ROOMS) test(`FA-E-32: Im Raum „${room}“ passen die Klickkörper aus Kapitel 3 zu ihren Graukästen`, async () => {
  const ids = new Set((JSON.parse(readFileSync(new URL(`../../kapitel3/world3d/${room}/beigabe.json`, import.meta.url), "utf8")) as { assets: { id: string }[] }).assets.map(({ id }) => id));
  const things = game.worlds.get(room)!.assets.filter(({ id }) => ids.has(id) && hasModel(id));
  assert.ok(things.length > 0, "keine Modelle gefunden");
  assert.deepEqual(await looseBodies(things), []);
});

test("FA-E-32: Auf der Plakette steht der Vorname und sonst nichts", () => {
  assert.equal(content.items.get("plakette")!.def.description, `„${NAME[0]}${NAME.slice(1).toLowerCase()}.“ Darunter ist Platz.`);
});

test("FA-E-32: Der Hausplan im Korridor nennt genau die Stationen vom Brett und aus Vitas Text", () => {
  const names = STATIONS.map(({ name }) => name), look = content.rooms.get("korridor")!.def.hotspots!["hotspot-karte"]!.verbs!.look!;
  const lines = look.flatMap((step) => (step.type === "say" ? [step.text] : []));
  assert.deepEqual(names, lines.map((line) => line.split(".")[0]));
  assert.deepEqual(names, content.boards.get("k3-weg")!.def.places!.map((place) => ("text" in place ? place.text : undefined)));
});
