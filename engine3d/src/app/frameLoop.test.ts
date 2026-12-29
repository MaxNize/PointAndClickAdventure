import assert from "node:assert/strict";
import test from "node:test";
import { runFrames } from "./frameLoop.ts";

/** Seite, die sich verdecken lässt */
function pageOf() {
  const listeners = new Set<() => void>(), page = { visibilityState: "visible" as DocumentVisibilityState, addEventListener: (_: string, f: () => void) => { listeners.add(f); }, removeEventListener: (_: string, f: () => void) => { listeners.delete(f); } };
  return { page: page as unknown as Document, listeners, show(state: DocumentVisibilityState) { page.visibilityState = state; for (const f of [...listeners]) f(); } };
}

test("FA-E-33: Ohne Grafikkarte zeichnet die Bildschleife kein Bild mehr und bestellt keines nach", (t) => {
  let next: ((now: number) => void) | undefined, now = performance.now(), lost = false, drawn = 0;
  const before = Object.getOwnPropertyDescriptor(globalThis, "requestAnimationFrame");
  Object.defineProperty(globalThis, "requestAnimationFrame", { configurable: true, value: (step: typeof next) => { next = step; return 1; } });
  t.after(() => { if (before) Object.defineProperty(globalThis, "requestAnimationFrame", before); else Reflect.deleteProperty(globalThis, "requestAnimationFrame"); });
  const screen = () => { const step = next; next = undefined; step?.((now += 1000 / 60)); };
  runFrames({ limit: () => "unbegrenzt", stopped: () => lost, draw: () => { drawn++; }, page: pageOf().page });
  for (let i = 0; i < 3; i++) screen();
  assert.equal(drawn, 3);
  lost = true;
  for (let i = 0; i < 3; i++) screen();
  assert.equal(drawn, 3);
  assert.equal(next, undefined);
});

test("FA-E-65: Zurück aus einem verdeckten Tab bekommt das Bild höchstens 50 ms, ein Ruck in der sichtbaren Seite zählt ganz", (t) => {
  let next: ((now: number) => void) | undefined, now = performance.now(), stopped = false;
  const before = Object.getOwnPropertyDescriptor(globalThis, "requestAnimationFrame"), { page, listeners, show } = pageOf(), got: number[] = [];
  Object.defineProperty(globalThis, "requestAnimationFrame", { configurable: true, value: (step: typeof next) => { next = step; return 1; } });
  t.after(() => { if (before) Object.defineProperty(globalThis, "requestAnimationFrame", before); else Reflect.deleteProperty(globalThis, "requestAnimationFrame"); });
  const after = (ms: number) => { const step = next; next = undefined; step?.((now += ms)); };
  runFrames({ limit: () => "unbegrenzt", stopped: () => stopped, draw: (ms) => { got.push(Math.round(ms)); }, page });
  after(20);
  after(3000);
  show("hidden");
  show("visible");
  after(60_000);
  after(20);
  assert.deepEqual(got.slice(1), [3000, 50, 20]);
  stopped = true;
  after(20);
  assert.equal(listeners.size, 0);
});
