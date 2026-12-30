// Die Dinge aus Kapitel 3: Lesbar ist auf ihnen nur, was der Text im Spiel nennt.
import assert from "node:assert/strict";
import test from "node:test";
import { STATIONS } from "../../assets-src/korridor-karte/plan.ts";
import { NAME } from "../../assets-src/plakette/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { content } = loadGame(GAMES.kapitel3);

test("FA-E-32: Auf der Plakette steht der Vorname und sonst nichts", () => {
  assert.equal(content.items.get("plakette")!.def.description, `„${NAME[0]}${NAME.slice(1).toLowerCase()}.“ Darunter ist Platz.`);
});

test("FA-E-32: Der Hausplan im Korridor nennt genau die Stationen vom Brett und aus Vitas Text", () => {
  const names = STATIONS.map(({ name }) => name), look = content.rooms.get("korridor")!.def.hotspots!["hotspot-karte"]!.verbs!.look!;
  const lines = look.flatMap((step) => (step.type === "say" ? [step.text] : []));
  assert.deepEqual(names, lines.map((line) => line.split(".")[0]));
  assert.deepEqual(names, content.boards.get("k3-weg")!.def.places!.map((place) => ("text" in place ? place.text : undefined)));
});
