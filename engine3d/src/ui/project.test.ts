import assert from "node:assert/strict";
import test from "node:test";
import { bubblePlace, bubbleScale, tailAt } from "./project.ts";

const view = { width: 1920, height: 1080 }, bubble = { width: 700, height: 100 };

test("FA-E-38: Blase sitzt mittig 16 Einheiten über dem Kopf und bleibt im Fenster", () => {
  assert.deepEqual(bubblePlace({ x: 960, y: 500 }, bubble, view), { left: 610, top: 384 });
  assert.deepEqual(bubblePlace({ x: 20, y: 40 }, bubble, view), { left: 0, top: 0 });
  assert.deepEqual(bubblePlace({ x: 1900, y: 2000 }, bubble, view), { left: 1220, top: 980 });
});

test("FA-E-38: Größe folgt der Fensterhöhe, im Hochformat der Breite", () => {
  assert.equal(bubbleScale(view), 1);
  assert.equal(bubbleScale({ width: 1280, height: 720 }), 720 / 1080);
  assert.ok(760 * bubbleScale({ width: 600, height: 1000 }) < 600);
});

test("FA-E-38: Spitze zeigt auf den Kopf, nie über die Ecke hinaus, und fehlt neben der Blase", () => {
  assert.equal(tailAt({ x: 960, y: 500 }, { left: 610, top: 384 }, bubble), 350);
  assert.equal(tailAt({ x: 5, y: 500 }, { left: 0, top: 384 }, bubble), 28);
  assert.equal(tailAt({ x: -30, y: 500 }, { left: 0, top: 384 }, bubble), undefined);
  assert.equal(tailAt({ x: 20, y: 40 }, { left: 0, top: 0 }, bubble), undefined);
});
