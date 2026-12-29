// Gedrückthalten mit Maus, Finger und Tasten (FA-E-20, FA-E-41), im Spiel mit echtem Kern.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { bindHold, CLICK_MS, type HoldUse } from "./bindHold.ts";
import { createDismissed } from "./dismissed.ts";
import type { HoldLook } from "./hold.ts";
import { endSpeech, sequenceHold } from "./sequence.ts";

const say = (text: string) => ({ type: "say" as const, text });
const STEPS = [say("Eins."), { type: "wait", ms: 60_000 }, say("Zwei."), { type: "wait", ms: 60_000 }, { type: "setFlag", flag: "ende" }];
const DIALOG = { id: "frage", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Na?" }], options: [{ id: "ja", text: "Ja", end: true }] } } };
const content = () => ({
  game: { player: "a", text: { minMs: 1000, msPerChar: 10 } },
  rooms: new Map([["r", { def: { id: "r", walkable: { outer: [[0, 0], [100, 0], [100, 100], [0, 100]] }, depth: { far: { y: 0, scale: 1 }, near: { y: 100, scale: 1 } }, spawns: { start: { x: 50, y: 50, facing: "front" } } }, svg: "", file: "" }]]),
  characters: new Map([["a", { def: { id: "a", speed: 300, height: 300, textColor: "#ffffff" }, file: "" }]]), items: new Map(),
  dialogs: new Map([["frage", DIALOG]]), clocks: new Map(), rounds: new Map(), cutscenes: new Map([["szene", { id: "szene", steps: STEPS }], ["wahl", { id: "wahl", steps: [{ type: "startDialog", dialog: "frage" }] }]]),
}) as unknown as ContentIndex;

/** Knopf und Auswahl: Hier gilt der Klick dem Element. */
const element = (selector: string) => ({ closest: (list: string) => (list.split(", ").includes(selector) ? {} : null) });

function screen(t: TestContext, use: HoldUse) {
  const page = new EventTarget(), arrived: string[] = [], frames: ((ms: number) => void)[] = [], document = globalThis.document;
  let ms = 0, look: HoldLook | undefined;
  Object.assign(globalThis, { document: { querySelector: () => null } });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.after(() => { Object.assign(globalThis, { document }); });
  const off = bindHold(use, { page, view: { show: (l) => { look = { ...l }; }, hide: () => { look = undefined; } }, frame: (f) => frames.push(f), clock: () => ms });
  for (const type of ["click", "contextmenu", "keydown", "keyup"]) page.addEventListener(type, () => arrived.push(type));
  const fire = (type: string, props: object = {}) => {
    const e = Object.assign(new Event(type, { cancelable: true }), props);
    if ("on" in props) Object.defineProperty(e, "target", { value: props.on });
    page.dispatchEvent(e);
    return e;
  };
  const wait = (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) { ms += 1000 / 60; t.mock.timers.tick(1000 / 60); for (const f of frames.splice(0)) f(ms); } };
  const mouse = { button: 0, buttons: 1, pointerId: 1, detail: 1, clientX: 100, clientY: 100 };
  const down = (more: object = {}) => fire("pointerdown", { ...mouse, ...more }), up = (more: object = {}) => { fire("pointerup", { ...mouse, ...more }); fire("click", { ...mouse, ...more }); };
  const key = (type: "keydown" | "keyup", name = " ", more: object = {}) => fire(type, { key: name, code: name, repeat: false, ...more });
  return { fire, wait, down, up, key, off, arrived, look: () => look, click: (more?: object) => { down(more); wait(0.1); up(more); } };
}

function game(t: TestContext, cutscene?: string) {
  const host = createRuntimeHost(createRuntime(content(), { room: "r", spawn: "start" })), { runtime } = host, sent: unknown[] = [];
  if (cutscene) runtime.runEffects([{ type: "startCutscene", cutscene }]);
  host.onCommand((c) => sent.push(c));
  const ctx = { host, stage: { worlds: new Map() } }; // ohne Szene, mit ihr: sequence.test.ts
  return { ...screen(t, sequenceHold(ctx, createDismissed())), host, runtime, sent };
}
const LINE = { type: "skip", line: true }, SKIP = { type: "skip" };

test("FA-E-20: Ein Klick beendet in einer Sequenz nur den Satz, ohne Satz erscheint der Hinweis, viele Klicks überspringen nichts", (t) => {
  const g = game(t, "szene");
  g.click();
  assert.deepEqual([g.sent, g.runtime.state.speech, g.look()?.text ?? 0], [[LINE], undefined, 0]);
  for (let i = 0; i < 20; i++) g.click();
  assert.deepEqual([g.sent, g.runtime.state.cutscenes, g.look()?.text, g.arrived], [[LINE], ["szene"], 1, []]);
  g.fire("contextmenu"); g.runtime.tick(60_000); g.fire("contextmenu");
  assert.deepEqual([g.sent, g.runtime.state.speech, g.arrived], [[LINE, LINE], undefined, []], "Rechtsklick ebenso");
});

for (const [name, begin, end] of [["Maus", "down", "up"], ["Leertaste", " ", " "], ["Eingabe", "Enter", "Enter"]] as const)
  test(`FA-E-20: ${name} eine Sekunde halten überspringt einmal, das Loslassen danach löst im Spiel nichts aus`, (t) => {
    const g = game(t, "szene"), press = () => (begin === "down" ? g.down() : g.key("keydown", begin)), lift = () => (end === "up" ? g.up() : g.key("keyup", end));
    press(); g.wait(0.9);
    assert.deepEqual([g.sent, g.look()?.ring], [[], 1]);
    g.wait(0.2);
    assert.deepEqual([g.sent, g.runtime.state.flags.has("ende"), g.runtime.busy], [[SKIP], true, false]);
    g.runtime.runEffects([say("Danach.")]);
    if (begin !== "down") for (let i = 0; i < 5; i++) g.key("keydown", begin, { repeat: true });
    g.wait(2); lift();
    assert.deepEqual([g.sent.length, g.runtime.state.speech?.text, g.arrived], [1, "Danach.", []]);
    g.wait(1); g.arrived.length = 0;
    press(); lift();
    assert.deepEqual(g.arrived, begin === "down" ? ["click"] : ["keydown", "keyup"], "der nächste Druck gehört wieder dem Spiel");
  });

test("FA-E-20: Endet die Sequenz von selbst, während jemand hält, bleibt auch die nächste unberührt", (t) => {
  const g = game(t, "szene");
  g.down(); g.wait(0.8);
  g.runtime.dispatch(SKIP);
  g.runtime.runEffects([{ type: "startCutscene", cutscene: "wahl" }]);
  g.wait(2); g.up();
  assert.deepEqual([g.sent, g.runtime.state.speech?.text, g.arrived], [[SKIP], "Na?", []]);
});

test("FA-E-20: Fokus weg, Finger abgebrochen oder außerhalb losgelassen gilt als losgelassen, Tastenwiederholung zählt nicht als Druck", (t) => {
  const g = game(t, "szene");
  for (const end of [() => g.fire("blur"), () => g.fire("pointercancel", { pointerId: 1 }), () => g.fire("pointermove", { pointerId: 1, buttons: 0 })]) {
    g.down(); g.wait(0.5); end(); g.wait(1);
    assert.deepEqual([g.sent, g.look()], [[], undefined]);
  }
  g.key("keydown", " "); g.wait(0.5); g.fire("blur");
  for (let i = 0; i < 40; i++) { g.key("keydown", " ", { repeat: true }); g.wait(0.05); }
  assert.deepEqual([g.sent, g.arrived], [[], []]);
});

test("FA-E-20: Geht ein Loslassen verloren, löst der nächste Druck den alten ab, und nach der Sequenz ist nichts blockiert", (t) => {
  const g = game(t, "szene");
  g.key("keydown", " "); g.wait(0.5);
  g.click();
  assert.deepEqual([g.sent, g.arrived], [[LINE], []], "Klick nach verlorener Taste");
  g.key("keydown", " "); g.wait(0.5);
  g.key("keydown", " "); g.wait(0.9);
  assert.equal(g.sent.length, 1, "die Sekunde beginnt neu");
  g.wait(0.2);
  assert.deepEqual(g.sent, [LINE, SKIP], "dieselbe Taste noch einmal gehalten");
  g.fire("contextmenu"); g.key("keydown", " "); g.key("keyup", " ");
  assert.deepEqual(g.arrived, ["contextmenu", "keydown", "keyup"], "Rechtsklick und Taste gehören wieder dem Spiel");
});

test("FA-E-20: Löst eine Taste die gehaltene Maus ab, erreicht deren Klick das Spiel trotzdem nicht", (t) => {
  const g = game(t, "szene");
  g.down(); g.wait(0.3); g.key("keydown", " "); g.wait(1.1);
  assert.deepEqual([g.sent, g.runtime.busy], [[SKIP], false], "die Taste überspringt");
  g.up(); g.key("keyup", " "); g.wait(1);
  assert.deepEqual([g.sent.length, g.arrived], [1, []]);
  g.click();
  assert.deepEqual(g.arrived, ["click"], "der nächste Klick gehört wieder dem Spiel");
});

test("FA-E-40: Auch nach dem Abräumen wartet das Halten auf eine Maus, die eine Taste abgelöst hat, und nur auf sie", (t) => {
  const g = screen(t, { owns: () => true, now: () => "fahrt", skip() {}, whole: true });
  g.down(); g.key("keydown", " "); g.off(); g.key("keyup", " "); g.wait(1); g.up();
  assert.deepEqual(g.arrived, []);
  g.click();
  assert.deepEqual(g.arrived, ["click"]);
});

test("FA-E-20: Wer beim Halten den Blick dreht, überspringt nichts. Ein leichtes Zittern stört nicht", (t) => {
  for (const [far, sent] of [[60, []], [8, [SKIP]]] as const) {
    const g = game(t, "szene");
    g.down(); g.wait(0.3); g.fire("pointermove", { pointerId: 1, buttons: 1, clientX: 100 + far, clientY: 100 }); g.wait(1.5); g.up();
    assert.deepEqual([g.sent, g.arrived], [sent, []], `${far} Bildpunkte`);
    t.mock.timers.reset();
  }
});

test("FA-E-20: Knöpfe, Antworten und offene Fenster behalten Klick und Taste, das Inventar nicht", (t) => {
  const g = game(t, "szene");
  g.click({ on: element("button") }); g.key("keydown", " ", { on: element(".dialog-choices") }); g.key("keydown", "h");
  assert.deepEqual([g.sent, g.arrived], [[], ["click", "keydown", "keydown"]]);
  g.fire("contextmenu", { on: element(".inventory") });
  assert.deepEqual([g.sent, g.arrived.length], [[LINE], 3]);
});

test("FA-E-20: Wartet ein Gespräch in der Sequenz auf eine Antwort, tut weder Klick noch Halten etwas", (t) => {
  const g = game(t, "wahl");
  g.click();
  assert.equal(g.runtime.state.dialog?.options.length, 1);
  g.click(); g.down(); g.wait(1.5); g.up();
  assert.deepEqual([g.sent, g.look(), g.arrived], [[LINE], undefined, []]);
});

test("FA-E-18: Ohne Sequenz und während der Türfahrt bleibt alles beim Klick des Spiels", (t) => {
  const g = game(t);
  g.runtime.runEffects([say("Hallo.")]);
  g.click(); g.key("keydown", " ");
  assert.deepEqual([g.sent, g.look(), g.arrived], [[], undefined, ["click", "keydown"]]);
  endSpeech(g.runtime);
  assert.deepEqual([g.sent, g.runtime.busy], [[SKIP], false]);
  g.runtime.runEffects([{ type: "startCutscene", cutscene: "szene" }]);
  endSpeech(g.runtime);
  assert.equal(g.sent.length, 1, "in der Sequenz zählt nur das Halten");
  g.host.hold("fahrt"); g.arrived.length = 0;
  g.click();
  assert.deepEqual([g.sent.length, g.arrived], [1, ["click"]]);
});

test("FA-E-40: In der Eröffnung zählt jede Taste gleich, auch Esc, nur Ton und Tastenkürzel gehen durch. Abgeräumt gehört nur noch der laufende Druck dazu", (t) => {
  let skips = 0;
  const g = screen(t, { owns: () => true, now: () => "fahrt", skip: () => { skips++; }, whole: true });
  g.key("keydown", "Escape"); g.wait(0.1); g.key("keyup", "Escape"); g.wait(0.1);
  assert.deepEqual([skips, g.look()?.text, g.arrived], [0, 1, []]);
  g.key("keydown", "m"); g.key("keydown", "r", { ctrlKey: true }); g.key("keydown", "Shift");
  assert.equal(g.arrived.length, 3);
  for (let i = 1; i <= 12; i++) assert.equal(g.key("keydown", `F${i}`).defaultPrevented, false, `F${i} gehört dem Browser`);
  g.wait(1.1);
  assert.deepEqual([skips, g.arrived.splice(3).length], [0, 12]);
  g.key("keydown", "Escape"); g.wait(1.1);
  assert.equal(skips, 1);
  g.off(); g.key("keydown", "Escape", { repeat: true }); g.key("keyup", "Escape");
  assert.equal(g.arrived.length, 3);
  g.key("keydown", "Escape");
  assert.equal(g.arrived.length, 4);
});

test("FA-E-40: Beim Antippen kommt der Klick später. Auch nach dem Abräumen erreicht er das Spiel nicht, der nächste schon", (t) => {
  const g = screen(t, { owns: () => true, now: () => "fahrt", skip() {}, whole: true });
  g.down(); g.fire("contextmenu"); g.wait(1.1); g.off(); g.fire("pointerup", { pointerId: 1 }); g.wait(0.2); g.fire("click", { detail: 1 });
  assert.deepEqual(g.arrived, []);
  g.fire("click", { detail: 1 });
  assert.deepEqual(g.arrived, ["click"]);
  assert.ok(CLICK_MS > 200);
});
