// Verdeckter Tab (FA-E-65): Das erste sichtbare Bild danach bringt höchstens 50 ms Spielzeit, ein Ruck in der sichtbaren Seite zählt ganz.
import test from "node:test";
import assert from "node:assert/strict";
import { watchHiddenTab } from "./hiddenTab.ts";
import { rafClock } from "./rafClock.ts";

function fakePage() {
  const listeners = new Set(), page = { visibilityState: "visible", addEventListener: (_, f) => listeners.add(f), removeEventListener: (_, f) => listeners.delete(f) };
  return { page, listeners, show(state) { page.visibilityState = state; for (const f of [...listeners]) f(); } };
}

test("FA-E-65: gekürzt wird nur das erste sichtbare Bild nach dem Verdecken", () => {
  const { page, show, listeners } = fakePage(), tab = watchHiddenTab(page);
  assert.deepEqual([tab.limit(16), tab.limit(3000)], [16, 3000]);
  show("hidden");
  assert.equal(tab.limit(1000), 50, "ein einzelnes Bild, noch verdeckt");
  show("visible");
  assert.deepEqual([tab.limit(10_000), tab.limit(3000)], [50, 3000]);
  tab.stop();
  assert.equal(listeners.size, 0);
});

test("FA-E-65: eine Seite, die verdeckt startet, bekommt ihre Wartezeit nicht als Spielzeit", () => {
  const { page, show } = fakePage();
  page.visibilityState = "hidden";
  const tab = watchHiddenTab(page);
  show("visible");
  assert.equal(tab.limit(60_000), 50);
});

test("FA-E-65: die Uhr der 2D-Fassung gibt nach einem verdeckten Tab höchstens 50 ms weiter", (t) => {
  const { page, show, listeners } = fakePage(), got = [];
  let next;
  const fake = { document: page, requestAnimationFrame: (step) => { next = step; return 1; }, cancelAnimationFrame: () => { next = undefined; } };
  for (const [name, value] of Object.entries(fake)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => (before ? Object.defineProperty(globalThis, name, before) : Reflect.deleteProperty(globalThis, name)));
  }
  const stop = rafClock.start((ms) => got.push(ms));
  next(1000);
  next(1016);
  show("hidden");
  show("visible");
  next(301_016);
  next(301_116);
  stop();
  assert.deepEqual([got, next, listeners.size], [[0, 16, 50, 100], undefined, 0]);
});
