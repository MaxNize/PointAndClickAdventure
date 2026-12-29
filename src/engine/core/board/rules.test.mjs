// Tests des Legebretts (FA-E-62): Ablegen, Tauschen, Drehen und Werten. Ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { judge, place, turn } from "./rules.ts";

const PIECES = ["a", "b", "c", "d", "e"], PLACES = ["p1", "p2", "p3", "p4", "p5"], TURNS = 8;
const board = {
  pieces: Object.fromEntries(PIECES.map((p) => [p, {}])), places: PLACES.map((id) => ({ id })),
  solution: Object.fromEntries(PLACES.map((at, i) => [at, { piece: PIECES[i] }])),
};
const loose = Object.fromEntries(PIECES.map((p) => [p, { turn: 0 }]));
const lay = (laid, count = PIECES.length) => PIECES.slice(0, count).reduce((now, p, i) => place(now, p, PLACES[i]), laid);

test("FA-E-62: Mit vier von fünf Stücken ist nichts entschieden, mit fünf richtigen ist es gelöst", () => {
  assert.equal(judge(board, loose), "incomplete");
  assert.equal(judge(board, lay(loose, 4)), "incomplete");
  assert.equal(judge(board, lay(loose)), "solved");
});

test("FA-E-62: Ein verdrehtes oder zwei vertauschte Stücke sind falsch, jede falsche Drehung zählt", () => {
  for (const piece of PIECES) {
    let laid = lay(loose);
    for (let i = 1; i < TURNS; i++) { laid = turn(laid, piece, 1, TURNS); assert.equal(judge(board, laid), "wrong", `${piece}, ${i}`); }
  }
  assert.equal(judge(board, place(lay(loose), "a", "p2")), "wrong");
});

test("FA-E-62: Ein Platz ohne Lösung muss leer bleiben", () => {
  const { p5: _, ...four } = board.solution;
  assert.equal(judge({ ...board, solution: four }, lay(loose, 4)), "solved");
  assert.equal(judge({ ...board, solution: four }, lay(loose)), "wrong");
});

test("FA-E-62: Ablegen auf belegtem Platz tauscht, kein Stück ist doppelt oder weg", () => {
  for (const piece of PIECES) for (const to of PLACES) {
    const before = lay(loose), after = place(before, piece, to);
    assert.deepEqual(Object.keys(after).toSorted(), PIECES);
    assert.deepEqual(PIECES.map((p) => after[p].place).toSorted(), PLACES, `${piece} auf ${to}`);
    assert.equal(after[piece].place, to);
  }
  // Vom Rand auf einen belegten Platz: Das andere liegt danach am Rand
  const after = place(lay(loose, 4), "e", "p1");
  assert.deepEqual([after.e.place, after.a.place], ["p1", undefined]);
  assert.equal(place(after, "e", undefined).e.place, undefined);
});

test("FA-E-62: Ein unbekanntes Stück ändert nichts, eine Lage bleibt beim Rechnen unberührt", () => {
  const before = lay(loose), copy = structuredClone(before);
  assert.equal(place(before, "x", "p1"), before);
  assert.equal(turn(before, "x", 1, TURNS), before);
  place(before, "a", "p2"); turn(before, "a", 1, TURNS);
  assert.deepEqual(before, copy);
});

test("FA-E-62: Eine ganze Umdrehung ergibt die alte Lage, rückwärts vor dem ersten Schritt kommt der letzte", () => {
  let laid = loose;
  for (let i = 0; i < TURNS; i++) laid = turn(laid, "a", 1, TURNS);
  assert.deepEqual(laid, loose);
  assert.equal(turn(loose, "a", -1, TURNS).a.turn, TURNS - 1);
});
