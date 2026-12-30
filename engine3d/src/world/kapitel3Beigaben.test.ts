// Die Dinge aus Kapitel 3: Lesbar ist auf ihnen nur, was der Text im Spiel nennt, und wo ein Raum fertig ist, steht keines mehr als grauer Klotz.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { STATIONS } from "../../assets-src/korridor-karte/plan.ts";
import { NAME } from "../../assets-src/plakette/index.ts";
import { NOTE } from "../../assets-src/zimmer-bett-zettel/index.ts";
import { LETTER, SHEET } from "../../assets-src/zimmer-tischbrief/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { greyExtras, hasModel, looseBodies } from "./greyExtras.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), { content } = game;
/** Räume mit Dingen aus Kapitel 3, dazu die, die dort noch als Graukasten stehen dürfen */
const ROOMS: Readonly<Record<string, readonly string[]>> = { korridor: [], zimmer: [], halle: ["halle-sockel"], buero: [] };

/** Was Kapitel 3 selbst in den Raum stellt. In grauen Räumen stehen daneben noch Klötze aus Kapitel 2. */
const idsOf = (room: string) => new Set((JSON.parse(readFileSync(new URL(`../../kapitel3/world3d/${room}/beigabe.json`, import.meta.url), "utf8")) as { assets: { id: string }[] }).assets.map(({ id }) => id));

for (const [room, open] of Object.entries(ROOMS)) test(`FA-E-32: Im Raum „${room}“ steht kein Ding aus Kapitel 3 als Graukasten, das fertig sein soll`, () => {
  const ids = idsOf(room);
  assert.deepEqual(greyExtras(game, room).filter((id) => ids.has(id)), [...open].sort());
});

for (const room of Object.keys(ROOMS)) test(`FA-E-32: Im Raum „${room}“ passen die Klickkörper aus Kapitel 3 zu ihren Graukästen`, async () => {
  const ids = idsOf(room);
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

test("FA-E-32: Auf den Papieren im Zimmer steht Wort für Wort, was die Bücher vorlesen", () => {
  for (const [book, lines] of Object.entries({ "s5f-brief-tuer": LETTER, "s5f-blatt": SHEET, "s5f-zettel": NOTE })) {
    assert.equal(lines.join(" "), content.books.get(book)!.def.pages.map(({ text }) => text.replaceAll("\n", " ")).join(" "), book);
  }
});
