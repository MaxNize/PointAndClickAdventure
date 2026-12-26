import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "../world/loadGame.ts";
import { setBeginning } from "./beginning.ts";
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
