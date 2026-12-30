// Vom Prolog nach Kapitel 1 im durchgehenden Spiel: Der Anfang ist der Endstand, und jeder Weg durch Kapitel 1 geht von dort bis zum Ende.
import assert from "node:assert/strict";
import test from "node:test";
import { chain, endsOf, fullWays } from "./chainTesting.ts";
import { carriedExactly, sameAsFixedStart } from "./chainView.ts";

const before = endsOf(0, []);

test("FA-E-92: Kapitel 1 beginnt mit den Flags und dem Inventar, mit denen der Prolog endete", () => {
  assert.equal(before.length, 2, "Lösungsweg und „Splitter geben“");
  for (const { state } of before) carriedExactly(1, state);
});

test("FA-E-93: Jeder ganze Weg durch Kapitel 1 geht nach jedem Ende des Prologs", () => {
  assert.equal(endsOf(1, before).length, before.length * fullWays(1).length);
});

test("FA-E-92: Kapitel 1 sieht mit dem echten Anfang aus wie mit dem festen", () => sameAsFixedStart(chain, 1, before[0]!));
