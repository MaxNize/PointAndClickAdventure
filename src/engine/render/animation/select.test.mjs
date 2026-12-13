// Tests der Auswahl der Animation je Zustand und Ansicht (FA-E-12 Figurenanimation, Asset-Vertrag: Figur) und der
// erzwungenen Animation des Testraums (FA-DEV-19).
import test from "node:test";
import assert from "node:assert/strict";
import { animationFor, chooseAnimation } from "./select.ts";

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

test("FA-DEV-19: ohne erzwungene Animation dasselbe wie animationFor, loop aus der Datei", () => {
  for (const activity of ["idle", "walk", "talk", "unbekannt"])
    for (const v of ["side", "front", "back"]) {
      const name = animationFor(ANIMATIONS, activity, v);
      assert.deepEqual(chooseAnimation(ANIMATIONS, activity, v), name === undefined ? undefined : { name });
    }
});

test("FA-DEV-19: die erzwungene Animation geht vor dem Zustand, mit ihrer loop-Vorgabe", () => {
  for (const activity of ["idle", "walk", "talk"]) {
    assert.deepEqual(chooseAnimation(ANIMATIONS, activity, "side", { name: "talk", loop: true }), { name: "talk", loop: true });
    assert.deepEqual(chooseAnimation(ANIMATIONS, activity, "back", { name: "walk", loop: false }), { name: "walk", loop: false });
  }
});

test("FA-DEV-19: fehlt der erzwungenen Animation die Ansicht, gilt idle mit loop aus der Datei", () => {
  assert.deepEqual(chooseAnimation(ANIMATIONS, "walk", "back", { name: "talk", loop: true }), { name: "idle" });
  assert.deepEqual(chooseAnimation(ANIMATIONS, "idle", "side", { name: "gibt-es-nicht", loop: true }), { name: "idle" });
  assert.equal(chooseAnimation({ talk: ANIMATIONS.talk }, "idle", "back", { name: "talk", loop: true }), undefined);
  assert.equal(chooseAnimation(undefined, "idle", "side", { name: "idle", loop: true }), undefined);
});
