// Spielstand und Schrittrunde (FA-E-71, FA-E-72): Ein Stand aus einer Fassung ohne Runde lädt unverändert, das Format bleibt gleich.
import test from "node:test";
import assert from "node:assert/strict";
import { filesOf, flag, post, start, STEP, task, walk } from "../effects/round/testRound.mjs";
import { loadContent } from "../content/load.ts";
import { createRuntime } from "../runtime/runtime.ts";
import { snapshotState } from "../runtime/state.ts";
import { memorySaveStore } from "./saveStore.ts";

/** Gespeichert mit demselben Inhalt, bevor es die Runde gab */
function oldSave() {
  const files = filesOf(walk());
  delete files["content/rounds/runde.json"];
  const { content, errors } = loadContent(files), store = memorySaveStore();
  assert.deepEqual([errors, content.rounds.size], [[], 0]);
  const rt = createRuntime(content, { room: "saal", spawn: "start" }, [], store);
  rt.runEffects([flag("durch")]);
  rt.dispatch({ type: "walkTo", point: [300, 900] });
  for (let i = 0; i < 100; i++) rt.tick(20);
  assert.deepEqual(rt.dispatch({ type: "save" }), { ok: true });
  return { store, text: store.read(), state: snapshotState(rt.state) };
}

test("FA-E-71, FA-E-72: Stand aus einer Fassung ohne Runde lädt unverändert, alle Figuren stehen am Ausgangsplatz, die Runde beginnt von vorn", () => {
  for (const [def, who, open, x] of [[walk(), "gast", "a", 600], [post(), "links", "nah", 900]]) {
    const { store, text, state } = oldSave(), g = start(def, { store });
    assert.deepEqual(g.rt.dispatch({ type: "load" }), { ok: true });
    assert.deepEqual([snapshotState(g.rt.state), g.log.filter((e) => e.includes(".")), g.flags()], [state, [], []]);
    assert.deepEqual(["gast", "links", "rechts"].map(g.x), [500, 600, 1400]);
    assert.deepEqual(g.rt.dispatch({ type: "save" }), { ok: true });
    assert.equal(store.read(), text, "Neu gesichert ist der Text derselbe");
    g.act(task(open), STEP);
    assert.equal(g.x(who), x);
  }
});
