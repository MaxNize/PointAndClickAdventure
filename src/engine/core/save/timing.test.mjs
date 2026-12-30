// Spielstand, Sanduhr und Zeitspiel (FA-E-63, FA-E-64, FA-E-66): Mitten im Spiel wird nie gesichert, geschaffte Runden stehen in Flags.
import test from "node:test";
import assert from "node:assert/strict";
import { beat, call, lists, OPEN, set, start } from "../timing/testTiming.mjs";
import { brew, pot } from "../timing/testBrewing.mjs";
import { snapshotState } from "../runtime/state.ts";
import { atRest } from "./saveState.ts";
import { memorySaveStore } from "./saveStore.ts";

test("FA-E-63: Bei offenem Zeitspiel save.busy, danach geht Sichern, und der Stand lädt mit geschafften Runden", () => {
  const store = memorySaveStore(), g = start(beat({}, [lists(1)]), { store });
  assert.equal(g.send("save"), "save.busy");
  g.win();
  assert.equal(g.send("save"), true);
  const h = start(beat({}, [lists(1)]), { store, open: false });
  assert.equal(h.send("load"), true);
  h.run(OPEN);
  assert.deepEqual([h.flags(), h.open()], [["round.1", "solved"], undefined]);
  const still = { cutscenes: [], player: { path: [] } };
  assert.deepEqual([atRest(false, still), atRest(false, { ...still, timing: g.open() ?? {} })], [true, false]);
});

test("FA-E-63, FA-E-64: Ein Stand aus einer Fassung ohne Zeitspiel lädt unverändert, das Spiel beginnt von vorn", () => {
  for (const make of [beat, call]) {
    const store = memorySaveStore(), without = (files) => { delete files["content/timings/spiel.json"]; };
    const old = start(make(), { store, open: false, edit: without });
    old.run(set("vorher"));
    assert.equal(old.send("save"), true);
    const text = store.read(), g = start(make(), { store, open: false });
    assert.equal(g.send("load"), true);
    assert.deepEqual(snapshotState(g.rt.state), snapshotState(old.rt.state));
    assert.deepEqual([g.send("save"), store.read()], [true, text]);
    g.run(OPEN);
    assert.deepEqual([g.open().round, g.open().phase], [0, "play"]);
  }
});

test("FA-E-63: Eine ablaufende Sanduhr schließt das Zeitspiel ungelöst, beim nächsten Mal geht es bei der offenen Runde weiter", () => {
  const edit = (files) => { files["content/clocks/glas.json"] = { schemaVersion: 1, id: "glas", seconds: 15, elapsed: [set("abgelaufen")] }; };
  const g = start(beat(), { edit, open: false });
  g.run({ type: "startClock", clock: "glas" }, OPEN, set("danach"));
  g.win();
  assert.equal(g.open().round, 1, "Bei offenem Spiel läuft sie weiter");
  while (g.open()) g.rt.tick(50);
  for (let i = 0; i < 3; i++) g.rt.tick(50);
  assert.deepEqual([g.log.filter((e) => !e.startsWith("clock.")).slice(-3), g.count("fertig"), g.flags()], [["timingClosed", "danach", "abgelaufen"], 0, ["round.1"]]);
  g.run(OPEN);
  assert.equal(g.open().round, 1);
  g.win();
  assert.equal(g.count("fertig"), 1);
});

test("FA-E-66, FA-E-85: Beim Brauen save.busy, nach dem Zurücktreten geht Sichern, und der Stand lädt mit Runden, Fehlern und ruhigem Kessel", () => {
  for (const calm of [false, true]) {
    const store = memorySaveStore(), g = pot(brew(), { store });
    g.win();
    g.wait(() => g.heat().ready);
    g.drop("kugel");
    if (calm) g.send("calmTiming");
    assert.equal(g.send("save"), "save.busy");
    g.send("leaveTiming");
    assert.equal(g.send("save"), true);
    const h = pot(brew(), { store, open: false, items: [] });
    assert.equal(h.send("load"), true);
    h.enter();
    assert.deepEqual([h.open().round, h.open().faults, h.heat().calm, h.heat().heat, h.held()], [1, 1, calm, 0.1, ["kugel", "leim", "salbe"]]);
    h.finish();
    assert.deepEqual(h.flags(), ["round.1", "round.2", "round.3", "round.4", "solved"]);
  }
});
