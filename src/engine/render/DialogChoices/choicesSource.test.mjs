// Tests der Quelle für die Dialogauswahl (FA-E-19): Angebot aus dem Kern, stabile Liste für React, leer nach der Wahl,
// nach Dialogende und nach dem Spielende. Mit echter Laufzeit, ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../core/runtime/runtime.ts";
import { choicesSource } from "./choicesSource.ts";

const DIALOG = {
  schemaVersion: 1, id: "d", start: "a",
  nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], options: [{ id: "weiter", text: "Weiter", next: "a" }, { id: "ende", text: "Ende", effects: [{ type: "endGame" }], end: true }] } },
};

function runtime() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 1 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 1000, facing: "right" } },
  };
  return createRuntime({
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([["r", { def, svg: "", file: "" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300, height: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map([["d", DIALOG]]), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  }, { room: "r", spawn: "start" });
}

test("FA-E-19: Auswahl zeigt das Angebot des Kerns, gleiche Liste bis zur Änderung, leer nach Wahl und Spielende", () => {
  const rt = runtime();
  const source = choicesSource(rt);
  let changes = 0;
  const off = source.subscribe(() => changes++);
  assert.deepEqual(source.getSnapshot(), []);
  rt.runEffects([{ type: "startDialog", dialog: "d" }]);
  assert.deepEqual(source.getSnapshot(), [], "während der Zeile");
  rt.tick(1000);
  const first = source.getSnapshot();
  assert.deepEqual(first.map((o) => o.text), ["Weiter", "Ende"]);
  assert.equal(source.getSnapshot(), first, "stabile Referenz für useSyncExternalStore");
  assert.equal(changes, 1);
  rt.dispatch({ type: "choose", option: "weiter" });
  assert.deepEqual(source.getSnapshot(), [], "nach der Wahl zurückgezogen");
  rt.tick(1000);
  assert.notEqual(source.getSnapshot(), first, "neues Angebot, neue Liste");
  rt.dispatch({ type: "choose", option: "ende" });
  assert.deepEqual(source.getSnapshot(), []);
  assert.equal(rt.state.ended, true);
  assert.ok(changes >= 5, `Änderungen gemeldet: ${changes}`);
  off();
});
