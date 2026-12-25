import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES } from "../../../tools/lib/games.mjs";
import { loadGame } from "../../world/loadGame.ts";
import { seen } from "./laundry.ts";

const room = loadGame(GAMES.hauptspiel!).worlds.get("zimmer")!, deep = (z: number) => z * 200;

test("FA-E-31: Die Wäsche fehlt, sobald die Kamera hinter der Vorderwand steht, und hängt in jeder Ansicht im Zimmer", () => {
  const { standard, ...inside } = room.cameras;
  assert.equal(seen(deep(standard.position[2])), false);
  // Zoom auf die halbe Entfernung (LIMITS in follow.ts): Auch dann blickt sie von der Wäsche weg.
  for (const [name, view] of Object.entries(inside)) assert.equal(seen(deep(view!.position[2])), true, name);
  const hangs = room.assets.find(({ id }) => id === "waeschestange")!.at![1];
  assert.ok(!seen(hangs) && hangs - 960 <= 100, "sie verschwindet erst kurz vor der Stange");
});
