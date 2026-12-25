// Überspringen in Szenen ohne Knöpfe braucht zwei Klicks (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import { createEventBus } from "@engine/core/runtime/events.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { skip } from "./skip.ts";
import { HINT_SEC } from "./twice.ts";

function setup(t: { after(f: () => void): void; mock: { timers: { enable(o: { apis: ["setTimeout"] }): void; tick(ms: number): void } } }, { bare = true, cutscenes = ["ende"] } = {}) {
  const before = globalThis.document, hints: string[] = [], events = createEventBus() as unknown as { emit(type: string, payload: object): void }, log = { skips: 0 };
  const make = () => ({ textContent: "", setAttribute() {}, remove() { hints.pop(); } });
  Object.assign(globalThis, { document: { documentElement: { hasAttribute: (n: string) => n === "data-scene-no-ui" && bare }, createElement: make, body: { append: (e: { textContent: string }) => hints.push(e.textContent) } } });
  t.after(() => { Object.assign(globalThis, { document: before }); });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const runtime = { state: { cutscenes }, events, dispatch() { log.skips++; events.emit("cutsceneEnded", { cutscene: "ende", skipped: true }); } } as unknown as Runtime;
  return { hints, log, events, click: () => skip(runtime), wait: (sec: number) => t.mock.timers.tick(sec * 1000) };
}

test("FA-E-41: In einer Sequenz ohne Knöpfe zeigt der erste Klick den Hinweis, der zweite überspringt", (t) => {
  const { hints, log, click } = setup(t as never);
  click();
  assert.deepEqual([log.skips, hints], [0, ["Noch einmal klicken: Überspringen"]]);
  click();
  assert.deepEqual([log.skips, hints], [1, []]);
});
test("FA-E-41: Nach 2 s ist der Hinweis weg, der nächste Klick ist wieder ein erster, ebenso in der nächsten Sequenz", (t) => {
  const { hints, log, events, click, wait } = setup(t as never);
  click(); wait(HINT_SEC + 0.1);
  assert.deepEqual(hints, []);
  click();
  events.emit("cutsceneEnded", { cutscene: "ende", skipped: false });
  assert.deepEqual(hints, []);
  click();
  assert.deepEqual([log.skips, hints.length], [0, 1]);
});
test("FA-E-41: Mit Knöpfen und bei Sätzen im Gespräch genügt ein Klick wie bisher", (t) => {
  for (const how of [{ bare: false }, { cutscenes: [] }]) { const { hints, log, click } = setup(t as never, how); click(); assert.deepEqual([log.skips, hints], [1, []]); t.mock.timers.reset(); }
});
