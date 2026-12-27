import assert from "node:assert/strict";
import test from "node:test";
import { bubblePlace, bubbleScale, clearOf, overHeads, tailAt, widthOver } from "./project.ts";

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

test("FA-E-38: Blase weicht Knöpfen und Inventar aus und gleitet dabei, statt zu springen", () => {
  const buttons = { left: 1640, right: 1896, top: 24, bottom: 76 }, bag = { left: 24, right: 300, top: 24, bottom: 116 }, at = (left: number, top: number) => clearOf({ left, top }, bubble, [buttons, bag], view).left;
  assert.equal(at(1200, 40), 1640 - 16 - 700);
  assert.equal(at(20, 40), 316);
  assert.equal(at(600, 40), 600);
  assert.equal(at(1200, 300), 1200);
  for (let top = 40; top < 200; top++) assert.ok(Math.abs(at(1200, top + 1) - at(1200, top)) < 10, `${top}`);
});

test("FA-E-38: Passt die Blase nicht über den Kopf, wird sie breiter statt höher, aber nie bis unter Inventar und Knöpfe", () => {
  const blocks = [{ left: 24, right: 364, top: 20, bottom: 136 }, { left: 1706, right: 1896, top: 24, bottom: 76 }], tall = { width: 760, height: 160 }, width = (y: number, size = tall, on = view, at = blocks) => widthOver({ y }, size, 42, at, on);
  assert.deepEqual([width(218), width(217), width(67)], [760, 1200, 1200], "16 Einheiten Abstand müssen bleiben");
  assert.equal(width(140, { width: 500, height: 76 }), 760, "eine Zeile passt auch über einen hohen Kopf");
  const slim = { width: 1440, height: 1080 }, unit = bubbleScale(slim), right = [blocks[0]!, { left: 1226, right: 1416, top: 24, bottom: 76 }];
  assert.ok(Math.abs(width(67, tall, slim, right) - (1226 - 364 - 32 * unit)) < 1e-9);
  assert.equal(width(67, tall, slim, [blocks[0]!, { left: 900, right: 1416, top: 24, bottom: 76 }]), 760 * unit, "nie schmaler als sonst");
});

test("FA-E-38: Blase hebt sich über den Kopf daneben, aber nicht über weit entfernte Figuren", () => {
  const top = (x: number, y: number) => overHeads({ left: 400, top: 300 }, bubble, [{ x, y }], view).top;
  assert.equal(top(900, 380), 380 - 8 - 100);
  assert.equal(top(1300, 380), 300);
  assert.equal(top(900, 500), 300);
  assert.equal(top(900, 200), 300);
  for (let x = 1000; x < 1200; x++) assert.ok(Math.abs(top(x + 1, 380) - top(x, 380)) < 3, `${x}`);
});
