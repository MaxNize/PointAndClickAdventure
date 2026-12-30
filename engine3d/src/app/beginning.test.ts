import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "../world/loadGame.ts";
import { placeOfStart, setBeginning, startsAnew } from "./beginning.ts";
import { readGameOptions } from "./options.ts";

test("FA-E-52: ?room= zeigt in Kapitel 1 den Raum im Kapitel, im Hauptspiel wie bisher den Prolog", () => {
  const begun = (game: keyof typeof GAMES, search: string) => {
    const { content, layer } = loadGame(GAMES[game]), options = readGameOptions(search), runtime = createRuntime(content, { room: options.room ?? content.game!.startRoom, spawn: "probe" });
    setBeginning(runtime, options, layer);
    return { flags: [...runtime.state.flags].sort(), items: [...runtime.state.inventory.keys()].sort(), layer };
  };
  const { flags, items, layer } = begun("kapitel1", "?room=zimmer&flags=probe.flag&items=lagernotiz");
  assert.deepEqual(flags, [...layer!.start.flags, layer!.since, "probe.flag"].sort());
  assert.deepEqual(items, [...layer!.start.inventory.map((i) => i.item), "lagernotiz"].sort());
  for (const [game, search] of [["hauptspiel", "?room=zimmer&flags=probe.flag"], ["kapitel1", "?flags=probe.flag"]] as const) {
    const plain = begun(game, search);
    assert.deepEqual([plain.flags, plain.items], [["probe.flag"], []], `${game}${search}`);
  }
});

test("FA-E-57: Mit einem Spielstand steht genau dieser, ohne den Anfang der Schicht und ohne `onEnter`", () => {
  const { content, layer } = loadGame(GAMES.kapitel1), room = content.game!.startRoom, spawn = content.rooms.get(room)!.def.spawns[content.game!.startSpawn]!;
  const saved: SavedState = { schemaVersion: 1, room, player: { x: spawn.x, y: spawn.y, facing: "left" }, inventory: layer!.start.inventory.map((i) => ({ ...i })), flags: ["probe.flag", ...layer!.start.flags, layer!.since].sort() };
  const options = { ...readGameOptions(""), saved }, runtime = createRuntime(content, placeOfStart(content, options));
  setBeginning(runtime, options, layer);
  assert.equal(startsAnew(options), false);
  assert.equal(startsAnew({ ...options, opens: true }), true, "Kapitelanfang (FA-E-94)");
  assert.deepEqual(toSavedState(runtime.state), saved);
  assert.deepEqual([startsAnew(readGameOptions("")), startsAnew(readGameOptions("?room=zimmer"))], [true, false]);
});

test("FA-E-57: Der Startraum kommt vom Spielstand, sonst aus der Adresse, sonst vom Spiel", () => {
  const { content } = loadGame(GAMES.hauptspiel), { startRoom, startSpawn } = content.game!, saved = { room: "korridor" } as SavedState;
  assert.deepEqual(placeOfStart(content, {}), { room: startRoom, spawn: startSpawn });
  assert.equal(placeOfStart(content, { room: "zimmer" }).room, "zimmer");
  assert.equal(placeOfStart(content, { room: "zimmer", saved }).room, "korridor");
  assert.throws(() => placeOfStart(content, { room: "weg" }), /Raum „weg“ gibt es nicht\. Es gibt: /);
});
