// Brauen neben anderem, was gleichzeitig geschieht (FA-E-66, FA-E-85): Sanduhr, neuer Inhalt und der Wechsel in die ruhige Fassung mitten in „early“.
import assert from "node:assert/strict";
import test from "node:test";
import { brew, ITEMS, pot } from "./testBrewing.mjs";
import { OPEN, set, wait } from "./testTiming.mjs";

test("FA-E-66: Läuft eine Sanduhr ab, während eine Zutat zieht, schließt der Kessel ungelöst, und Geschafftes bleibt", () => {
  const edit = (files) => { files["content/clocks/glas.json"] = { schemaVersion: 1, id: "glas", seconds: 60, elapsed: [set("abgelaufen")] }; };
  const g = pot(brew({}, [{}, { holdMs: 60_000 }]), { edit, open: false });
  g.run({ type: "startClock", clock: "glas" });
  g.enter();
  g.win();
  g.ready();
  g.drop("leim");
  assert.equal(g.heat().pulls.item, "leim");
  g.wait(() => !g.open());
  g.rest(100);
  assert.deepEqual([g.rt.busy, g.count("abgelaufen"), g.count("danach"), g.count("fertig"), g.flags(), g.held()], [false, 1, 1, 0, ["round.1"], ITEMS]);
  g.run(OPEN);
  assert.deepEqual([g.open().round, g.heat().heat, g.heat().pulls], [1, 0.1, undefined]);
});

test("FA-E-85: calmTiming während „early“ lässt die Liste zu Ende laufen, danach geht dieselbe Runde ohne Zeitdruck weiter", () => {
  const g = pot(brew({ tray: [{ item: "kugel", early: [wait(400), set("zu-frueh")] }, { item: "leim" }, { item: "salbe" }] }));
  g.win();
  g.ready();
  const { run } = g.open();
  g.drop("kugel");
  assert.deepEqual([g.open().phase, g.send("calmTiming"), g.open().phase, g.heat().calm, g.count("zu-frueh")], ["before", true, "before", true, 0]);
  g.wait(() => g.open().phase === "play");
  assert.deepEqual([g.open().round, g.open().run, g.open().faults, g.count("zu-frueh")], [1, run, 0, 1]);
  g.finish();
  assert.deepEqual([g.count("fertig"), g.flags()], [1, ["round.1", "round.2", "round.3", "round.4", "solved"]]);
});

test("FA-E-66: Hat neuer Inhalt weniger Stufen als eingestellt, gilt ab der nächsten Runde die höchste, die es gibt", () => {
  let files;
  const g = pot(brew(), { edit: (f) => { files = f; } });
  g.wait(() => g.heat().fits);
  g.rest(1400);
  files["content/timings/spiel.json"] = brew({ flames: [0.05, 0.3, 1.4], calm: { flames: [0.1, 0.34, 0.9], tauMs: 350 } });
  g.rt.replaceContent(g.load());
  g.flame(3);
  g.wait(() => g.open().round === 1);
  g.rest(50);
  assert.deepEqual([g.heat().flame, g.heat().flames, Number.isFinite(g.heat().heat)], [2, 3, true]);
});
