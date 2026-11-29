// Tests zum Keyframe-Player (FA-DEV-15): Abbildung Keyframes → Zeitleiste und Pose → transform, ohne Browser und GSAP.
import test from "node:test";
import assert from "node:assert/strict";
import { composeOpacity, composeTransform, poseTransform, REST, trackTimeline } from "./timeline.ts";

test("FA-DEV-15: jede Eigenschaft läuft nur zwischen den Keyframes, die sie setzen", () => {
  const { start, segments } = trackTimeline([
    { t: 0, rotate: 0 },
    { t: 0.5, y: -4 },
    { t: 1, rotate: 10, y: 0, ease: "inOut" },
  ]);
  assert.deepEqual(start, { ...REST, rotate: 0, y: -4 });
  assert.deepEqual(segments, [
    { prop: "rotate", from: 0, to: 10, at: 0, duration: 1, ease: "power1.inOut" },
    { prop: "y", from: -4, to: 0, at: 0.5, duration: 0.5, ease: "power1.inOut" },
  ]);
});

test("FA-DEV-15: ohne ease ist der Übergang linear, ease gilt für den Weg zum Keyframe", () => {
  const { segments } = trackTimeline([{ t: 0, x: 0 }, { t: 1, x: 5 }, { t: 2, x: 0, ease: "out" }]);
  assert.deepEqual(segments.map((s) => s.ease), ["none", "power1.out"]);
});

test("FA-DEV-15: eine Eigenschaft hält vor ihrem ersten Keyframe dessen Wert", () => {
  const { start, segments } = trackTimeline([{ t: 0.4, y: 0 }, { t: 0.6, y: -8 }]);
  assert.equal(start.y, 0);
  assert.deepEqual(segments, [{ prop: "y", from: 0, to: -8, at: 0.4, duration: 0.6 - 0.4, ease: "none" }]);
});

test("FA-DEV-15: Ruhepose ergibt kein transform", () => {
  assert.equal(poseTransform({ ...REST }, [100, 115]), "");
  assert.equal(composeTransform({ ...REST }, [100, 115], null), "");
});

test("FA-DEV-15: Drehung und Skalierung wirken um den Drehpunkt, die Verschiebung danach", () => {
  const pose = { ...REST, rotate: 10, x: 2, y: -3, scale: 2, scaleY: 0.5 };
  assert.equal(poseTransform(pose, [100, 115]), "translate(2 -3) translate(100 115) rotate(10) scale(2 1) translate(-100 -115)");
});

test("FA-DEV-15: die Pose wirkt nach dem transform aus der Datei", () => {
  assert.equal(composeTransform({ ...REST, x: 1 }, undefined, "translate(5 0)"), "translate(1 0) translate(5 0)");
  assert.equal(composeTransform({ ...REST }, undefined, "translate(5 0)"), "translate(5 0)");
});

test("FA-DEV-15: Deckkraft multipliziert sich mit der Deckkraft aus der Datei", () => {
  assert.equal(composeOpacity({ ...REST, opacity: 0.5 }, "0.8"), "0.4");
  assert.equal(composeOpacity({ ...REST, opacity: 0.5 }, null), "0.5");
  assert.equal(composeOpacity({ ...REST }, null), null);
  assert.equal(composeOpacity({ ...REST }, "0.8"), "0.8");
});
