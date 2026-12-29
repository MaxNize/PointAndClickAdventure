// Maus und Tasten am Zeitspiel (FA-E-63, FA-E-64, FA-E-85), ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { bindTimingInput } from "./input.ts";

/** Fenster, dem man Ereignisse mit beliebigem Ziel schickt. `log`: was beim Spiel ankam */
function bound(kind) {
  const listeners = {}, log = [], timing = { kind, phase: "play" }, s = { open: timing, blocked: false };
  const button = (name) => ({ name, closest: () => true, focus() { page.activeElement = this; } });
  const calls = [button("a"), button("b"), button("c")], calm = button("calm"), body = { closest: () => null };
  const page = { activeElement: body, querySelector: () => (s.blocked ? {} : null) };
  const panel = { querySelectorAll: () => (kind === "call" ? calls : []), contains: (e) => e === calm || calls.includes(e) };
  const view = { addEventListener(type, f, { signal }) { (listeners[type] ??= []).push(f); signal.addEventListener("abort", () => { listeners[type] = []; }); } };
  const off = bindTimingInput({ open: () => s.open, panel: () => panel, hit: (t) => log.push(["hit", t]), call: (i, t) => log.push([i, t]), view, page });
  /** Rückgabe: Kam das Ereignis beim Raum oder beim Browser nicht mehr an? */
  const send = (type, more) => {
    let taken = false;
    const e = { button: 0, timeStamp: 7, target: body, preventDefault() { taken = true; }, stopPropagation() {}, stopImmediatePropagation() {}, ...more };
    for (const f of listeners[type] ?? []) f(e);
    return taken;
  };
  return { s, timing, log, calls, calm, page, off, send, key: (key, more) => send("keydown", { key, ...more }), focused: () => page.activeElement.name };
}

test("FA-E-63: Der Klick ins Bild zählt beim Drücken mit seiner Zeit, sein `click` erreicht den Raum nicht", () => {
  const { log, send, timing, calm } = bound("beat");
  send("pointerdown", { timeStamp: 42 });
  timing.phase = "solved";
  assert.deepEqual([log, send("click")], [[["hit", 42]], true], "auch wenn die Runde dazwischen zu Ende ging");
  send("pointerdown");
  assert.deepEqual([log.length, send("click")], [1, false], "in einer Liste beendet der Klick den Satz");
  timing.phase = "play";
  send("pointerdown", { button: 2 }); send("pointerdown", { target: calm });
  assert.deepEqual([log.length, send("click", { target: calm })], [1, false], "rechte Taste und Knöpfe schlagen nicht");
});

test("FA-E-63: Leertaste und Eingabe schlagen einmal je Druck. „Ohne Zeitdruck“ behält seine Tasten, Fenster und Kürzel auch", () => {
  const { s, timing, log, key, page, calm } = bound("beat");
  assert.deepEqual([key(" "), key("Enter", { timeStamp: 9 }), key(" ", { repeat: true })], [true, true, true]);
  assert.deepEqual(log, [["hit", 7], ["hit", 9]]);
  page.activeElement = calm;
  assert.deepEqual([key(" "), key("Enter")], [false, false]);
  page.activeElement = {};
  assert.deepEqual([key(" ", { ctrlKey: true }), key("Escape"), key("Tab"), key("m"), key("1"), key("ArrowLeft")], Array(6).fill(false));
  s.blocked = true;
  assert.equal(key(" "), false);
  s.blocked = false; timing.phase = "before";
  assert.equal(key(" "), false, "in einer Liste beendet die Taste den Satz");
  s.open = undefined;
  assert.deepEqual([key(" "), log.length], [false, 2]);
});

test("FA-E-64: Ziffern rufen, Pfeile gehen im Kreis durch die Rufe, Eingabe ruft den gewählten", () => {
  const { log, key, send, focused } = bound("call");
  send("pointerdown"); key(" ");
  assert.deepEqual(log, [], "ein Klick ins Bild ruft nichts");
  key("2"); key("2", { repeat: true });
  assert.deepEqual(log, [[1, 7]]);
  const way = ["ArrowRight", "ArrowDown", "ArrowDown", "ArrowRight", "ArrowLeft", "ArrowUp"].map((k) => { key(k); return focused(); });
  assert.deepEqual(way, ["a", "b", "c", "a", "c", "b"]);
  assert.equal(key("Enter", { timeStamp: 11 }), true);
  assert.deepEqual(log.at(-1), [1, 11]);
});

test("FA-E-64: Nach dem Lösen kommt nichts mehr an", () => {
  const { off, key, log } = bound("call");
  off(); key("1");
  assert.deepEqual(log, []);
});
