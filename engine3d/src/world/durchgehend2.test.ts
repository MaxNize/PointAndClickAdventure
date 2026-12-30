// Von Kapitel 1 nach Kapitel 2 im durchgehenden Spiel: Der Anfang ist der Endstand, und jeder Weg durch Kapitel 2 geht von dort bis zum Ende.
import assert from "node:assert/strict";
import test from "node:test";
import { chain, distinct, endsOf, endsUpTo } from "./chainTesting.ts";
import { carriedExactly, sameAsFixedStart } from "./chainView.ts";

const before = endsOf(1, endsUpTo(0));

test("FA-E-92: Kapitel 2 beginnt mit den Flags und dem Inventar, mit denen Kapitel 1 endete", () => {
  assert.ok(before.length >= 4);
  for (const { state } of before) carriedExactly(2, state);
});

test("FA-E-93: Jeder ganze Weg durch Kapitel 2 geht nach jedem Ende von Kapitel 1", () => {
  // Einer der Endstände hat keinen Splitter mehr. Welche Wege dann fehlen dürfen, entscheidet `lacksSplitter`.
  assert.ok(before.some(({ state }) => !state.inventory.some(({ item }) => item === "splitter")));
  endsOf(2, distinct(before));
});

test("FA-E-92: Kapitel 2 sieht mit dem echten Anfang aus wie mit dem festen", () => sameAsFixedStart(chain, 2, before[0]!));
