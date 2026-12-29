// Die Reihenfolge der Stücke sieht man: Tab und die Papierstreifen gehen sie durch. Sie darf die Lösung nicht verraten (FA-E-62).
import assert from "node:assert/strict";
import test from "node:test";
import type { Board } from "@engine/core/schema/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

/** Stehen die Stücke wie ihre Plätze in der Datei, vorwärts oder rückwärts? */
function tells({ pieces, places, solution }: Pick<Board, "pieces" | "places" | "solution">): boolean {
  const wanted = places.flatMap(({ id }) => solution[id]?.piece ?? []), listed = Object.keys(pieces).filter((id) => wanted.includes(id));
  return wanted.length > 1 && [wanted, wanted.toReversed()].some((order) => order.join() === listed.join());
}

test("FA-E-62: Auf keinem Brett verrät die Reihenfolge der Stücke, wohin sie gehören", () => {
  const boards = Object.values(GAMES).flatMap((game) => [...loadGame(game).content.boards.values()].map(({ def }) => def));
  assert.ok(boards.length > 0);
  assert.deepEqual(boards.filter(tells).map(({ id }) => id), []);
});

test("FA-E-62: Eine verräterische Reihenfolge fällt auf, auch rückwärts und mit einem Stück zu viel", () => {
  const board = (...ids: string[]) => ({ pieces: Object.fromEntries(ids.map((id) => [id, { text: id }])), places: [{ id: "p1" }, { id: "p2" }, { id: "p3" }], solution: { p1: { piece: "a" }, p2: { piece: "b" }, p3: { piece: "c" } } });
  assert.deepEqual([board("a", "b", "c"), board("c", "b", "a"), board("a", "zu-viel", "b", "c"), board("b", "a", "c")].map(tells), [true, true, true, false]);
});
