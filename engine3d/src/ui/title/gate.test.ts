import assert from "node:assert/strict";
import test from "node:test";
import { createTitleGate } from "./gate.ts";

test("FA-E-38, FA-E-81: Eintreten geht erst, wenn alles geladen ist, und nur einmal", async () => {
  const gate = createTitleGate(0), phases: string[] = [];
  let opened = 0;
  gate.openWith(async () => { opened++; });
  gate.subscribe(() => phases.push(gate.view.phase));
  gate.enter();
  assert.equal(gate.view.phase, "loading");
  gate.progress(0.5, "halb");
  gate.progress(0.2, "zurück");
  assert.equal(gate.view.progress, 0.5, "der Fortschritt läuft nie rückwärts");
  gate.ready();
  gate.enter();
  gate.enter();
  await gate.entered;
  assert.equal(opened, 1);
  assert.deepEqual(phases, ["loading", "loading", "ready", "opening", "gone"]);
});

test("FA-E-38: Die Regie führt den Übergang: Das Kapitel wartet auf sie, und ein Fehler sperrt niemanden aus", async (t) => {
  const gate = createTitleGate(0), wait = Promise.withResolvers<void>();
  let clear = () => {}, entered = false;
  gate.openWith((title) => { clear = title.clear; return wait.promise; });
  void gate.entered.then(() => { entered = true; });
  gate.ready();
  gate.enter();
  assert.equal(gate.view.opening, "covered");
  clear();
  assert.equal(gate.view.opening, "clear");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(entered, false);
  const log = t.mock.method(console, "error", () => {});
  wait.reject(new Error("kaputt"));
  await gate.entered;
  assert.equal(log.mock.callCount(), 1);
  assert.equal(gate.view.phase, "gone");
});

test("FA-E-38: bricht die Regie den Übergang selbst ab, beginnt das Spiel, auch wenn ihr Versprechen offen bleibt. Vor dem Eintreten bleiben die Türen", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  for (const early of [false, true]) {
    const gate = createTitleGate(0), ways: (string | undefined)[] = [];
    gate.openWith(() => new Promise(() => {}));
    gate.subscribe(() => ways.push(gate.view.opening));
    gate.ready();
    if (early) gate.abort(new Error("kaputt"));
    gate.enter();
    if (!early) gate.abort(new Error("kaputt"));
    await gate.entered;
    assert.deepEqual([gate.view.phase, ways.at(-1), log.mock.callCount()], ["gone", early ? "doors" : "covered", early ? 2 : 1]);
  }
  assert.match(String(log.mock.calls[0]!.arguments[0]), /^title\.opening-failed: .*kaputt/);
});
