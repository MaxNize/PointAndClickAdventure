// Die Melodie im Zimmer von Kapitel 2 steht an drei Stellen: als Worte beim Summen, als Linie aus Graukästen und auf den Streifen
// am Brett. Passen sie nicht zusammen, lässt sich das Rätsel nur noch raten.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel2), LEVELS = ["tief", "hoch", "höher"];

/** Worte, die Vita beim Summen hört, je Gruppe */
const heard = content.cutscenes.get("r04-summen")!.steps.flatMap((s) => (s.type === "say" ? [s.text.toLowerCase().replace(/[ .…]+$/, "")] : []));

test("FA-E-68: Die Streifen am Brett tragen in der Lösung dieselbe Tonfolge, die Regina summt", () => {
  const board = content.boards.get("r04-melodie")!.def;
  assert.ok("solution" in board, "das Brett hat keine Lösung zum Vergleichen");
  const { pieces, places, solution } = board;
  const texts = places.map(({ id }) => pieces[solution[id]!.piece]!.text), tunes = texts.map((t) => /\((.+)\)$/.exec(t)?.[1]);
  assert.deepEqual(tunes, [...heard, undefined, undefined]);
  assert.equal(new Set(heard).size, 4, "zwei Gruppen klingen gleich");
});

test("FA-E-68: Die Linie an der Wand steigt und fällt wie die gesummten Töne", () => {
  const grey = worlds.get("zimmer")!.assets.find(({ id }) => id === "melodie")!.grey!, heights = [...new Set(grey.map(({ at }) => at[1]))].sort((a, b) => a - b);
  const drawn = [1, 2, 3, 4].map((n) => grey.filter(({ part }) => part === `r04-ton-${n}`).sort((a, b) => a.at[0] - b.at[0]).map(({ at }) => LEVELS[heights.indexOf(at[1])]).join(", "));
  assert.deepEqual(drawn, heard);
});
