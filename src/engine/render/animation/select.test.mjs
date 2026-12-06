// Tests der Auswahl der Animation je Zustand und Ansicht (FA-E-12 Figurenanimation, Asset-Vertrag: Figur).
import test from "node:test";
import assert from "node:assert/strict";
import { animationFor } from "./select.ts";

const view = { tracks: [] };
const ANIMATIONS = {
  idle: { loop: true, duration: 2, views: { side: view, front: view, back: view } },
  walk: { loop: true, duration: 0.8, views: { side: view, front: view, back: view } },
  talk: { loop: true, duration: 0.4, views: { side: view, front: view } },
};

test("FA-E-12: stehen → idle, laufen → walk, sprechen → talk, in jeder Ansicht, die es gibt", () => {
  for (const v of ["side", "front", "back"]) {
    assert.equal(animationFor(ANIMATIONS, "idle", v), "idle");
    assert.equal(animationFor(ANIMATIONS, "walk", v), "walk");
  }
  assert.equal(animationFor(ANIMATIONS, "talk", "side"), "talk");
  assert.equal(animationFor(ANIMATIONS, "talk", "front"), "talk");
});

test("FA-E-12: fehlt talk in back, spielt die Figur dort idle", () => {
  assert.equal(animationFor(ANIMATIONS, "talk", "back"), "idle");
});

test("FA-E-12: ohne animations.json oder ohne idle in der Ansicht keine Animation", () => {
  assert.equal(animationFor(undefined, "walk", "side"), undefined);
  assert.equal(animationFor({ talk: ANIMATIONS.talk }, "talk", "back"), undefined);
});
