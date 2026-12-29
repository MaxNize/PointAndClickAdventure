// Klicken, Ziehen und Mausrad am Brett (FA-E-62, FA-E-68), ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { mayReturn, onDrop, onPiece, onPlace, onTray, wheelSteps } from "./hand.ts";

const laid = { a: { turn: 0 }, b: { place: "links", turn: 0 } };
const carried = (piece) => ({ piece, carried: true }), chosen = (piece) => ({ piece, carried: false });

test("FA-E-68: erst das Stück, dann der Platz, danach bleibt es gewählt, liegt aber fest", () => {
  const { hand } = onPiece(undefined, laid, "a");
  assert.deepEqual(hand, carried("a"));
  assert.deepEqual(onPlace(hand, "rechts"), { hand: chosen("a"), lay: { piece: "a", place: "rechts" } });
  assert.deepEqual(onPlace(chosen("a"), "links"), { hand: chosen("a") });
  assert.deepEqual(onPlace(undefined, "links"), { hand: undefined });
});

test("FA-E-68: ein belegter Platz tauscht nur, solange man ein Stück trägt", () => {
  assert.deepEqual(onPiece(carried("a"), laid, "b").lay, { piece: "a", place: "links" });
  assert.deepEqual(onPiece(chosen("a"), laid, "b"), { hand: carried("b") });
  assert.deepEqual(onPiece(carried("b"), laid, "a"), { hand: carried("a") });
  assert.deepEqual(onPiece(carried("a"), laid, "a"), { hand: undefined });
});

test("FA-E-68: in die Ablage zurück kommt nur, was auf einem Platz lag", () => {
  assert.deepEqual(onTray(carried("b"), laid).lay, { piece: "b", place: null });
  assert.deepEqual([onTray(carried("a"), laid), onTray(chosen("b"), laid)], [{ hand: undefined }, { hand: undefined }]);
  assert.deepEqual([carried("b"), carried("a"), chosen("b"), undefined].map((hand) => mayReturn(hand, laid)), [true, false, false, false]);
});

test("FA-E-68: neben allem losgelassen bleibt ein Stück, wo es war", () => {
  assert.equal(onDrop("a", undefined).lay, undefined);
  assert.deepEqual([onDrop("a", null).lay, onDrop("a", "links").lay], [{ piece: "a", place: null }, { piece: "a", place: "links" }]);
});

test("FA-E-62: eine Raste des Mausrads ist ein Drehschritt, kleine Wege sammeln sich, ein Richtungswechsel beginnt neu", () => {
  const px = (deltaY) => ({ deltaY, deltaMode: 0 });
  assert.deepEqual([wheelSteps(0, px(100)), wheelSteps(0, px(-250)), wheelSteps(0, { deltaY: 3.1, deltaMode: 1 }).steps], [{ steps: 1, rest: 0 }, { steps: -2, rest: -50 }, 1]);
  assert.deepEqual([wheelSteps(80, px(30)), wheelSteps(80, px(-30))], [{ steps: 1, rest: 10 }, { steps: 0, rest: -30 }]);
});
