import assert from "node:assert/strict";
import test from "node:test";
import { runFrames } from "./frameLoop.ts";

test("FA-E-33: Ohne Grafikkarte zeichnet die Bildschleife kein Bild mehr und bestellt keines nach", (t) => {
  let next: ((now: number) => void) | undefined, now = performance.now(), lost = false, drawn = 0;
  const before = Object.getOwnPropertyDescriptor(globalThis, "requestAnimationFrame");
  Object.defineProperty(globalThis, "requestAnimationFrame", { configurable: true, value: (step: typeof next) => { next = step; return 1; } });
  t.after(() => { if (before) Object.defineProperty(globalThis, "requestAnimationFrame", before); else Reflect.deleteProperty(globalThis, "requestAnimationFrame"); });
  const screen = () => { const step = next; next = undefined; step?.((now += 1000 / 60)); };
  runFrames({ limit: () => "unbegrenzt", stopped: () => lost, draw: () => { drawn++; } });
  for (let i = 0; i < 3; i++) screen();
  assert.equal(drawn, 3);
  lost = true;
  for (let i = 0; i < 3; i++) screen();
  assert.equal(drawn, 3);
  assert.equal(next, undefined);
});
