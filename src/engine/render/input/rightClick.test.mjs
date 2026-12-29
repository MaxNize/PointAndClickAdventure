// Tests des Rechtsklicks im Raum (FA-E-19: kein Kontextmenü, solange ein Skript läuft). Mit echter Laufzeit, ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../core/runtime/runtime.ts";
import { inventoryRightClick, leftClickAction, rightClickAction } from "./rightClick.ts";

const DIALOG = { schemaVersion: 1, id: "d", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], options: [{ id: "x", text: "X", end: true }] } } };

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
    items: new Map(), dialogs: new Map([["d", DIALOG]]),
    clocks: new Map(), rounds: new Map(), cutscenes: new Map([["s", { schemaVersion: 1, id: "s", steps: [{ type: "wait", ms: 500 }, { type: "startDialog", dialog: "d" }] }]]),
  }, { room: "r", spawn: "start" });
}

test("FA-E-19: Rechtsklick öffnet das Menü nur im Ruhezustand, während eines Sprechtexts überspringt er, sonst nichts", () => {
  assert.equal(rightClickAction(undefined), "none", "ohne Laufzeit");
  const rt = runtime();
  assert.equal(rightClickAction(rt), "menu", "Ruhezustand");
  rt.runEffects([{ type: "wait", ms: 500 }]);
  assert.equal(rightClickAction(rt), "none", "Skript läuft ohne Sprechtext");
  rt.tick(500);
  rt.runEffects([{ type: "startDialog", dialog: "d" }]);
  assert.equal(rightClickAction(rt), "skip", "Zeile des Dialogs läuft");
  rt.dispatch({ type: "skip" });
  assert.deepEqual(rt.state.dialog?.options.map((o) => o.id), ["x"]);
  assert.equal(rightClickAction(rt), "none", "Dialog wartet auf die Auswahl: kein Menü");
  rt.dispatch({ type: "choose", option: "x" });
  assert.equal(rightClickAction(rt), "menu", "nach dem Dialog wieder");
  rt.runEffects([{ type: "endGame" }]);
  assert.equal(rightClickAction(rt), "none", "nach dem Spielende");
});

test("FA-E-20: Rechtsklick während einer Zwischensequenz überspringt auch ohne Sprechtext, dieselbe Regel wie der Linksklick", () => {
  const rt = runtime();
  rt.runEffects([{ type: "startCutscene", cutscene: "s" }]);
  assert.equal(rt.state.speech, undefined, "Sequenz wartet, kein Text");
  assert.equal(rightClickAction(rt), "skip", "Sequenz läuft: skip");
  rt.dispatch({ type: "skip" });
  assert.deepEqual(rt.state.dialog?.options.map((o) => o.id), ["x"], "Vorspulen hält an der Dialogauswahl");
  assert.equal(rightClickAction(rt), "skip", "Dialog in der Sequenz: weiter skip, ändert nichts");
  rt.dispatch({ type: "choose", option: "x" });
  assert.equal(rightClickAction(rt), "menu", "nach der Sequenz wieder das Menü");
});

test("FA-E-14: Rechtsklick auf einen Inventar-Eintrag folgt derselben Regel, das Menü gibt es nur im Ruhezustand", () => {
  assert.deepEqual(inventoryRightClick(undefined, "kugel"), { action: "none" });
  const rt = runtime();
  assert.equal(inventoryRightClick(rt, "kugel").menu, undefined, "nicht im Inventar: kein Menü");
  rt.runEffects([{ type: "addItem", item: "kugel" }]);
  const idle = inventoryRightClick(rt, "kugel");
  assert.equal(idle.action, "menu");
  assert.deepEqual(idle.menu?.entries.map((e) => e.action), ["inspect", "hold"]);
  rt.runEffects([{ type: "startDialog", dialog: "d" }]);
  assert.deepEqual(inventoryRightClick(rt, "kugel"), { action: "skip" }, "Zeile des Dialogs läuft");
  rt.dispatch({ type: "skip" });
  assert.deepEqual(inventoryRightClick(rt, "kugel"), { action: "none" }, "Dialog-Auswahl offen: kein Menü");
  rt.dispatch({ type: "choose", option: "x" });
  rt.runEffects([{ type: "endGame" }]);
  assert.deepEqual(inventoryRightClick(rt, "kugel"), { action: "none" }, "nach dem Spielende");
});

test("FA-E-20: Linksklick und Rechtsklick ins Inventar folgen derselben Skip-Regel wie der Rechtsklick im Raum", () => {
  assert.equal(leftClickAction(undefined), "none", "ohne Laufzeit");
  const rt = runtime();
  assert.equal(leftClickAction(rt), "command", "Ruhezustand: Befehl");
  rt.runEffects([{ type: "addItem", item: "kugel" }, { type: "wait", ms: 100 }]);
  assert.equal(leftClickAction(rt), "command", "anderes Skript: Befehl, den der Kern mit command.busy ablehnt");
  assert.deepEqual(inventoryRightClick(rt, "kugel"), { action: "none" });
  rt.tick(100);
  rt.runEffects([{ type: "startCutscene", cutscene: "s" }]);
  assert.equal(rt.state.speech, undefined, "Sequenz ohne Sprechtext");
  assert.equal(leftClickAction(rt), "skip");
  assert.deepEqual(inventoryRightClick(rt, "kugel"), { action: "skip" }, "kein Inventar-Menü in der Sequenz");
  rt.dispatch({ type: "skip" });
  rt.dispatch({ type: "choose", option: "x" });
  assert.equal(leftClickAction(rt), "command", "nach der Sequenz");
  rt.runEffects([{ type: "endGame" }]);
  assert.equal(leftClickAction(rt), "none", "nach dem Spielende");
});
