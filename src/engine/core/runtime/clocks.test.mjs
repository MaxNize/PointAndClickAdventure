// Sanduhr zur Laufzeit (FA-E-65): Wann Zeit vergeht, was beim Ablauf der Reihe nach geschieht, und was nach dem Laden gilt.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../content/load.ts";
import { memorySaveStore } from "../save/saveStore.ts";
import { clockDef } from "../schema/clock.ts";
import { room as roomSchema } from "../schema/room.ts";
import { readGauge } from "../state/gauges.ts";
import { createRuntime } from "./runtime.ts";

const AT = { x: 300, y: 800 }, START = { type: "startClock", clock: "glas" }, STOP = { type: "stopClock", clock: "glas" };
const set = (flag) => ({ type: "setFlag", flag }), item = (id) => ({ type: "addItem", item: id }), SAY = { type: "say", text: "Satz" };
const hotspot = (x, use) => ({ name: "Ziel", walkTo: { x, y: 800 }, facing: "back", verbs: { look: [], use } });
const roomOf = (id, hotspots = {}) => roomSchema.parse({
  schemaVersion: 1, id, name: id, walkable: { outer: [[100, 700], [1800, 700], [1800, 1000], [100, 1000]] },
  depth: { far: { y: 700, scale: 1 }, near: { y: 1000, scale: 1 } }, spawns: { start: { ...AT, facing: "right" } }, hotspots,
});
const HOTSPOTS = { "hotspot-weit": hotspot(1700, [set("getan")]), "hotspot-halt": hotspot(600, [STOP]) };

/** Zwei Räume und die Uhr `glas` (120 s). Läuft sie ab, kommt ein `ende` ins Inventar. Sätze dauern 1 s, die Figur geht 100 je Sekunde. */
function contentOf({ seconds = 120, elapsed = [item("ende")], others = {}, scene = [SAY] }) {
  const content = emptyContentIndex();
  content.game = { schemaVersion: 1, title: "T", startRoom: "saal", startSpawn: "start", player: "lio", defaults: {}, text: { minMs: 1000, msPerChar: 1 } };
  content.characters.set("lio", { def: { id: "lio", name: "lio", speed: 100, height: 300, textColor: "#ffffff" }, file: "lio" });
  for (const id of ["saal", "flur"]) content.rooms.set(id, { def: roomOf(id, HOTSPOTS), svg: "", file: id });
  for (const id of ["ende", "zweites"]) content.items.set(id, { def: { id, name: id, type: "alchemie" }, file: id });
  for (const [id, def] of Object.entries({ glas: { seconds, elapsed }, ...others })) content.clocks.set(id, { def: clockDef.parse({ schemaVersion: 1, id, ...def }), file: id });
  content.books.set("heft", { def: { schemaVersion: 1, id: "heft", title: "Heft", start: "1", pages: [{ label: "1", text: "Seite" }] }, file: "heft" });
  content.dialogs.set("frage", { schemaVersion: 1, id: "frage", start: "a", nodes: { a: { lines: [], options: [{ id: "gut", text: "Gut", end: true }, { id: "halt", text: "Halt", effects: [STOP], end: true }] } } });
  content.cutscenes.set("szene", { schemaVersion: 1, id: "szene", steps: scene });
  return content;
}

/** Laufzeit damit, in der `start` schon gelaufen ist */
function play({ start = [START], store = memorySaveStore(), ...setup } = {}) {
  const content = contentOf(setup);
  const rt = createRuntime(content, { room: "saal", spawn: "start" }, [], store), errors = [], log = [];
  rt.events.on("error", (e) => errors.push(e.code));
  rt.events.on("flagChanged", ({ flag, on }) => log.push(`${on ? "+" : "-"}${flag.replace("clock.glas.", "")}`));
  rt.runEffects(start);
  /** Lässt Sekunden vergehen, in Stücken von `piece` ms oder in einem Tick */
  const pass = (sec, piece = 50) => { for (let ms = sec * 1000; ms > 0; ms -= piece) rt.tick(Math.min(piece, ms)); };
  const send = (command) => rt.dispatch(command);
  return {
    rt, content, errors, log, pass, send, whole: (sec) => pass(sec, sec * 1000),
    rest: () => readGauge(rt.content, rt.state, "clock.glas"), ends: () => rt.state.inventory.get("ende") ?? 0,
    has: (name) => rt.state.flags.has(`clock.glas.${name}`), go: (target) => assert.deepEqual(send({ type: "interact", target, verb: "use" }), { ok: true }),
  };
}

test("FA-E-65: 120 s laufen genau einmal ab, in kleinen Stücken und in einem Tick", () => {
  for (const by of ["pass", "whole"]) {
    const g = play();
    g[by](119);
    assert.deepEqual([g.ends(), g.has("on"), g.has("9"), g.has("10")], [0, true, true, false], by);
    g[by](2);
    assert.deepEqual([g.ends(), g.has("on"), g.has("runs"), g.has("10"), g.rest()], [1, false, false, true, 0], by);
    g[by](300);
    assert.deepEqual([g.ends(), g.errors], [1, []], by);
  }
});

test("FA-E-65: je vergangenem Zehntel kommt ein Flag dazu, keins fällt weg", () => {
  const g = play();
  assert.equal(g.rest(), 1);
  assert.deepEqual(g.log, ["+on", "+runs"]);
  g.pass(11.9);
  assert.equal(g.log.length, 2);
  g.pass(0.1);
  assert.deepEqual(g.log.splice(2), ["+1"]);
  g.whole(48);
  assert.deepEqual(g.log.splice(2), ["+2", "+3", "+4", "+5"]);
  assert.equal(g.rest(), 0.5);
  g.pass(60);
  assert.deepEqual(g.log.splice(2), ["+6", "+7", "+8", "+9", "-runs", "+10", "-on"]);
});

test("FA-E-65: Gespräch, Zwischensequenz und einzelner Satz kosten keine Zeit, ein offenes Buch und wait schon", () => {
  const costs = (effect, sec = 10) => { const g = play(); g.rt.runEffects([effect]); g.pass(sec); return Math.round((1 - g.rest()) * 120); };
  assert.equal(costs({ type: "startDialog", dialog: "frage" }), 0);
  assert.equal(costs({ type: "startCutscene", cutscene: "szene" }, 0.9), 0);
  assert.equal(costs(SAY, 0.9), 0);
  assert.equal(costs({ type: "openBook", book: "heft" }), 10);
  assert.equal(costs({ type: "wait", ms: 60000 }), 10);
});

test("FA-E-65: runs ist in Gespräch und Szene aus, bei einem einzelnen Satz bleibt es an", () => {
  const runs = (effect) => { const g = play(); g.rt.runEffects([effect]); g.pass(0.1); return [g.has("on"), g.has("runs")]; };
  assert.deepEqual(runs({ type: "startDialog", dialog: "frage" }), [true, false]);
  assert.deepEqual(runs({ type: "startCutscene", cutscene: "szene" }), [true, false]);
  assert.deepEqual(runs(SAY), [true, true]);
  const g = play();
  g.rt.runEffects([{ type: "endGame" }]);
  assert.deepEqual([g.has("on"), g.has("runs")], [true, false]);
});

test("FA-E-65: ein großer Tick, in dem eine Szene endet oder ein Satz beginnt, kostet keine Zeit", () => {
  for (const effect of [{ type: "startCutscene", cutscene: "szene" }, SAY]) {
    const g = play();
    g.rt.runEffects([effect]);
    g.whole(10);
    assert.deepEqual([g.rest(), g.rt.busy], [1, false], effect.type);
  }
  const g = play({ start: [{ type: "wait", ms: 5000 }, START] });
  g.whole(10);
  assert.deepEqual([g.rest(), g.has("on")], [1, true], "die Uhr beginnt erst in diesem Tick");
  const again = play();
  again.rt.runEffects([{ type: "wait", ms: 5000 }, STOP, START]);
  again.whole(60);
  assert.deepEqual([again.rest(), again.has("on"), again.has("1")], [1, true, false], "neu gestartet zählt der alte Lauf nicht weiter");
});

test("FA-E-65: läuft sie beim Hingehen ab, geschieht die vorgemerkte Handlung nie, und die Figur steht", () => {
  const g = play({ seconds: 5 }), moved = [];
  let dropped = 0;
  g.rt.events.on("approachDropped", () => { dropped++; });
  g.rt.events.on("actorMoved", (e) => moved.push(e.moving));
  g.go("hotspot-weit");
  g.pass(6);
  const { x } = g.rt.state.player;
  assert.deepEqual([g.ends(), g.rt.approaching, moved.at(-1), g.rt.state.player.path], [1, false, false, []]);
  g.pass(30);
  assert.deepEqual([g.rt.state.player.x, g.rt.state.flags.has("getan"), dropped], [x, false, 1]);
});

test("FA-E-65: wer im letzten Tick ankommt und sie anhält, gewinnt", () => {
  const g = play({ seconds: 5 });
  g.go("hotspot-halt");
  g.whole(10);
  assert.deepEqual([g.ends(), g.has("on"), g.has("10"), g.rest()], [0, false, false, 1]);
});

test("FA-E-65: die laufende Handlung kommt zu Ende, erst dann folgt „abgelaufen“", () => {
  const g = play({ seconds: 5, elapsed: [{ type: "if", cond: { flag: "fertig" }, then: [item("ende")] }] });
  g.rt.runEffects([{ type: "wait", ms: 8000 }, { type: "walkTo", x: 500, y: 800 }, set("fertig")]);
  g.pass(6);
  assert.deepEqual([g.ends(), g.has("on"), g.has("runs"), g.has("10"), g.rest()], [0, true, false, false, 0]);
  assert.equal(g.send({ type: "walkTo", point: [900, 800] }).error.code, "command.busy");
  g.pass(5);
  assert.deepEqual([g.ends(), g.has("10"), g.rt.state.player.x], [1, true, 500], "der Weg der Handlung wird nicht abgebrochen");
});

test("FA-E-65: hält die laufende Handlung sie an, gibt es nur dieses eine Ende", () => {
  const g = play({ seconds: 5 });
  g.rt.runEffects([{ type: "wait", ms: 8000 }, STOP]);
  g.pass(60);
  assert.deepEqual([g.ends(), g.has("on"), g.has("10")], [0, false, false]);
  const talk = play({ seconds: 5 });
  talk.rt.runEffects([{ type: "wait", ms: 8000 }, { type: "startDialog", dialog: "frage" }]);
  talk.pass(9);
  talk.send({ type: "choose", option: "halt" });
  talk.pass(9);
  assert.equal(talk.ends(), 0);
});

test("FA-E-65: endet die Handlung durch einen Befehl, folgt „abgelaufen“ sofort, dazwischen geht nichts mehr", () => {
  const g = play({ seconds: 5 });
  g.rt.runEffects([{ type: "wait", ms: 6000 }, SAY]);
  g.pass(6.5);
  assert.equal(g.ends(), 0);
  g.send({ type: "skip" });
  assert.deepEqual([g.ends(), g.has("10")], [1, true]);
});

test("FA-E-65: ein offenes Buch geht beim Ablauf zu, der Rest seiner Liste kommt vor „abgelaufen“", () => {
  const g = play({ seconds: 5, elapsed: [{ type: "if", cond: { flag: "gelesen" }, then: [item("ende")] }] });
  g.rt.runEffects([{ type: "openBook", book: "heft" }, set("gelesen")]);
  g.pass(4.9);
  assert.ok(g.rt.state.book);
  g.pass(0.2);
  assert.deepEqual([g.rt.state.book, g.ends()], [undefined, 1]);
});

test("FA-E-65: stopClock hält endgültig an, ein neuer Start beginnt voll, zweimal starten ändert nichts", () => {
  const g = play();
  g.pass(60);
  g.rt.runEffects([START]);
  assert.equal(g.rest(), 0.5);
  g.rt.runEffects([STOP, STOP]);
  g.pass(300);
  assert.deepEqual([g.ends(), g.rest(), g.has("on"), g.has("runs"), g.has("5")], [0, 0.5, false, false, true]);
  g.rt.runEffects([START]);
  assert.deepEqual([g.rest(), g.has("on"), g.has("1"), g.has("5")], [1, true, false, false]);
  g.pass(121);
  g.rt.runEffects([START]);
  assert.deepEqual([g.ends(), g.has("10"), g.rest()], [1, false, 1]);
  g.pass(121);
  assert.equal(g.ends(), 2);
});

test("FA-E-65: sie läuft in jedem Raum weiter, und elapsed darf sie neu starten", () => {
  const g = play({ elapsed: [item("ende"), START] });
  g.pass(60);
  g.rt.runEffects([{ type: "changeRoom", room: "flur", spawn: "start" }]);
  assert.equal(g.rest(), 0.5);
  g.pass(61);
  assert.deepEqual([g.rt.state.room, g.ends(), g.has("on")], ["flur", 1, true]);
});

test("FA-E-65: mehrere Uhren enden nach ihrer Kennung, das Ende der ersten kann die zweite anhalten", () => {
  const other = { seconds: 120, elapsed: [item("zweites")] }, both = [{ type: "startClock", clock: "zeit" }, START];
  const got = (elapsed) => { const g = play({ others: { zeit: other }, start: both, elapsed }); g.whole(121); g.pass(5); return [...g.rt.state.inventory.keys()]; };
  assert.deepEqual(got([item("ende")]), ["ende", "zweites"]);
  assert.deepEqual(got([SAY, item("ende")]), ["ende", "zweites"]);
  assert.deepEqual(got([item("ende"), { type: "stopClock", clock: "zeit" }]), ["ende"]);
  assert.deepEqual(got([SAY, item("ende"), { type: "stopClock", clock: "zeit" }]), ["ende"]);
});

test("FA-E-65: der Spielstand trägt nur Flags, nach dem Laden zählt das angebrochene Zehntel neu", () => {
  const store = memorySaveStore(), g = play({ store });
  g.pass(63.6);
  assert.deepEqual(g.send({ type: "save" }), { ok: true });
  assert.equal(JSON.stringify(store.read()).includes("left"), false);
  g.pass(30);
  assert.deepEqual(g.send({ type: "load" }), { ok: true });
  assert.deepEqual([g.rest(), g.has("on"), g.has("6")], [0.5, true, false]);
  g.pass(59);
  assert.equal(g.ends(), 0);
  g.pass(2);
  assert.equal(g.ends(), 1);
  const stopped = play({ store, start: [] });
  stopped.send({ type: "load" });
  stopped.rt.runEffects([STOP]);
  stopped.send({ type: "save" });
  const later = play({ store, start: [] });
  later.send({ type: "load" });
  assert.deepEqual([later.rest(), later.has("on")], [0.5, false], "auch angehalten bleibt der Rest stehen");
});

test("FA-E-65: Flags von außen, die sich widersprechen, bereinigt der nächste Tick, „abgelaufen“ gilt", () => {
  const g = play({ start: [] });
  for (const name of ["on", "10"]) g.rt.setFlag(`clock.glas.${name}`);
  g.pass(1);
  assert.deepEqual([g.has("on"), g.has("runs"), g.rest(), g.ends()], [false, false, 0, 0]);
  const mid = play({ start: [] });
  for (const name of ["on", "8"]) mid.rt.setFlag(`clock.glas.${name}`);
  assert.equal(mid.rest(), 0.2);
  mid.pass(25);
  assert.equal(mid.ends(), 1);
});

test("FA-E-65: neuer Inhalt ändert den laufenden Rest nicht, ohne die Uhr ist sie aus", () => {
  const g = play(), next = (def) => ({ ...g.content, clocks: new Map(def ? [["glas", { def: { ...g.content.clocks.get("glas").def, ...def }, file: "glas" }]] : []) });
  g.pass(60);
  g.rt.replaceContent(next({ seconds: 600 }));
  assert.equal(g.rest(), 0.5);
  g.pass(59);
  assert.equal(g.ends(), 0);
  g.rt.replaceContent(next());
  assert.deepEqual([g.has("on"), g.has("runs"), g.rest()], [false, false, undefined]);
  g.pass(10);
  assert.deepEqual([g.ends(), g.errors], [0, []]);
});

test("FA-E-65: in einer Szene gestartet, beginnt sie erst danach, Vorspulen verbraucht nichts", () => {
  const g = play({ start: [{ type: "startCutscene", cutscene: "szene" }], scene: [START, { type: "wait", ms: 9000 }] });
  g.pass(5);
  assert.deepEqual([g.rest(), g.has("on"), g.has("runs")], [1, true, false]);
  g.send({ type: "skip" });
  assert.deepEqual([g.rest(), g.has("runs"), g.rt.busy], [1, true, false]);
});

test("FA-E-65: eine unbekannte Uhr meldet effect.clock-missing", () => {
  const g = play({ start: [] });
  g.rt.runEffects([{ type: "startClock", clock: "nichts" }, { type: "stopClock", clock: "nichts" }]);
  assert.deepEqual(g.errors, ["effect.clock-missing", "effect.clock-missing"]);
});
