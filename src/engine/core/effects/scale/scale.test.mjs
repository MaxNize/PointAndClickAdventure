// Waage zur Laufzeit (FA-E-67): auflegen, herunternehmen, Gleichstand und zu viel je einmal pro Wechsel, leeren und laden.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../content/load.ts";
import { createRuntime } from "../../runtime/runtime.ts";
import { memorySaveStore } from "../../save/saveStore.ts";
import { room as roomSchema } from "../../schema/room.ts";
import { scale as scaleSchema } from "../../schema/scale.ts";

const AT = { x: 300, y: 800 }, OPEN = { all: [{ not: { hasItem: "zehn" } }, { not: { flag: "scale.probe.on.zehn" } }] };
const ROOM = roomSchema.parse({
  schemaVersion: 1, id: "saal", name: "Saal", walkable: { outer: [[100, 700], [1800, 700], [1800, 1000], [100, 1000]] },
  depth: { far: { y: 700, scale: 1 }, near: { y: 1000, scale: 1 } }, spawns: { start: { ...AT, facing: "right" } }, hotspots: {},
  parts: { fort: { visibleIf: OPEN } },
});
const on = (item) => ({ type: "putOn", scale: "probe", item }), off = (item) => ({ type: "takeOff", scale: "probe", item }), CLEAR = { type: "clearScale", scale: "probe" };
const COUNT = { balanced: [{ type: "addItem", item: "gleich" }], tooMuch: [{ type: "addItem", item: "zuviel" }] };

/** Laufzeit mit einer Waage, Ziel 10. Von jedem Ding liegt eins im Inventar. `log`: Ereignisse in ihrer Reihenfolge */
function play({ values = { zehn: 10, sechs: 6, vier: 4 }, more = {}, store = memorySaveStore(), items = ["zehn", "sechs", "vier"] } = {}) {
  const content = emptyContentIndex();
  content.game = { schemaVersion: 1, title: "T", startRoom: "saal", startSpawn: "start", player: "lio", defaults: {}, text: { minMs: 100, msPerChar: 1 } };
  content.characters.set("lio", { def: { id: "lio", name: "lio", speed: 300, height: 300, textColor: "#ffffff" }, file: "lio" });
  content.rooms.set("saal", { def: ROOM, svg: "", file: "saal" });
  for (const id of ["zehn", "sechs", "vier"]) content.items.set(id, { def: { id, name: id, type: "quest", maxCount: 1 }, file: id });
  for (const id of ["gleich", "zuviel"]) content.items.set(id, { def: { id, name: id, type: "alchemie" }, file: id });
  content.scales.set("probe", { def: scaleSchema.parse({ schemaVersion: 1, id: "probe", target: 10, values, ...COUNT, ...more }), file: "probe" });
  const rt = createRuntime(content, { room: "saal", spawn: "start" }, [], store), log = [];
  rt.runEffects(items.map((item) => ({ type: "addItem", item })));
  rt.events.on("flagChanged", ({ flag, on: set }) => log.push(`${set ? "+" : "-"}${flag.replace("scale.probe.", "")}`));
  rt.events.on("inventoryChanged", ({ item, count }) => log.push(`${item} ${count}`));
  rt.events.on("partVisibilityChanged", ({ part, visible }) => log.push(`${part} ${visible}`));
  rt.events.on("error", ({ code }) => log.push(code));
  const run = (...effects) => { log.length = 0; rt.runEffects(effects); assert.equal(rt.busy, false); return [...log]; };
  return { rt, run, store };
}
const flags = ({ rt }) => [...rt.state.flags].map((f) => f.replace("scale.probe.", "")).sort();
const count = ({ rt }, item) => rt.state.inventory.get(item) ?? 0;
/** Wie oft Gleichstand und zu viel ihre Effekte ausgelöst haben */
const ran = (game) => [count(game, "gleich"), count(game, "zuviel")];
const held = (game) => ["zehn", "sechs", "vier"].map((item) => count(game, item));

test("FA-E-67: bei 6 von 10 laufen 0 Effekte, bei 6 + 4 genau 1-mal „balanced“", () => {
  const game = play();
  game.run(on("sechs"));
  assert.deepEqual([flags(game), ran(game), held(game)], [["on.sechs"], [0, 0], [1, 0, 1]]);
  game.run(on("vier"));
  assert.deepEqual([flags(game), ran(game), held(game)], [["equal", "on.sechs", "on.vier"], [1, 0], [1, 0, 0]]);
});

test("FA-E-67: 10 + 4 ist zu viel, 1-mal, auch wenn noch etwas dazukommt. Ohne die 4 läuft „balanced“ wieder", () => {
  const game = play();
  game.run(on("zehn"), on("vier"));
  assert.deepEqual([flags(game), ran(game)], [["on.vier", "on.zehn", "over"], [1, 1]]);
  game.run(on("sechs"));
  assert.deepEqual(ran(game), [1, 1], "von zu viel auf zu viel ist kein Wechsel");
  game.run(off("sechs"));
  assert.deepEqual(ran(game), [1, 1]);
  game.run(off("vier"));
  assert.deepEqual([flags(game), ran(game)], [["equal", "on.zehn"], [2, 1]]);
  game.run(off("zehn"));
  assert.deepEqual([flags(game), ran(game), held(game)], [[], [2, 1], [1, 1, 1]], "leichter werden löst nichts aus");
});

test("FA-E-67: beim Auflegen und Herunternehmen ist das Ding nie nirgends, kein Raumteil blitzt auf", () => {
  const game = play();
  assert.deepEqual(game.run(on("zehn")), ["+on.zehn", "zehn 0", "+equal", "gleich 1"]);
  assert.deepEqual(game.run(off("zehn")), ["zehn 1", "-on.zehn", "-equal"]);
});

test("FA-E-67: von Gleichstand auf zu viel und zurück gelten nie beide Flags zugleich", () => {
  const game = play();
  assert.deepEqual(game.run(on("zehn"), on("vier")).filter((e) => /equal|over/.test(e)), ["+equal", "-equal", "+over"]);
  assert.deepEqual(game.run(off("vier")).filter((e) => /equal|over/.test(e)), ["-over", "+equal"]);
});

test("FA-E-67: clearScale nimmt 14 auf einmal herunter und gibt alles zurück, 0 Effekte, danach wiegt sie neu", () => {
  const game = play();
  game.run(on("vier"), on("zehn"));
  const before = ran(game), log = game.run(CLEAR);
  assert.deepEqual([flags(game), held(game), ran(game)], [[], [1, 1, 1], before]);
  assert.ok(!log.some((e) => e === "+equal"), "ohne die 4, die zuerst fiele, wäre Gleichstand");
  assert.deepEqual(game.run(CLEAR), [], "auf der leeren Waage geschieht nichts");
  game.run(on("zehn"));
  assert.deepEqual(ran(game), [before[0] + 1, before[1]]);
});

test("FA-E-67: Höchstmenge 1 bleibt gewahrt. Wer das Ding schon wieder hat, lässt es auf der Waage liegen", () => {
  const game = play();
  game.run(on("zehn"), { type: "addItem", item: "zehn" });
  for (const effect of [off("zehn"), CLEAR]) {
    assert.deepEqual(game.run(effect), ["inventory.quest-limit"]);
    assert.deepEqual([flags(game), count(game, "zehn")], [["equal", "on.zehn"], 1]);
  }
});

test("FA-E-67: von mehreren Exemplaren liegt eins auf der Waage, das zweite bleibt im Inventar", () => {
  const game = play({ values: { gleich: 4 }, more: { balanced: [] }, items: ["gleich", "gleich"] });
  game.run(on("gleich"), on("gleich"));
  assert.deepEqual([flags(game), count(game, "gleich")], [["on.gleich"], 1]);
});

test("FA-E-67: was nicht geht, meldet seinen Code und ändert nichts, die Liste läuft weiter", () => {
  const game = play({ values: { zehn: 10 }, items: ["sechs"] }), weiter = { type: "setFlag", flag: "weiter" };
  assert.deepEqual(game.run(on("zehn"), on("sechs"), off("zehn"), weiter), ["item.not-in-inventory", "scale.item-unknown", "+weiter"]);
  const lost = [on("sechs"), off("sechs"), CLEAR].map((e) => ({ ...e, scale: "fehlt" }));
  assert.deepEqual(game.run(...lost), Array(3).fill("effect.scale-missing"));
  assert.deepEqual([flags(game), count(game, "sechs")], [["weiter"], 1]);
});

test("FA-E-67: „tooMuch“ darf die Waage selbst leeren", () => {
  const game = play({ more: { tooMuch: [CLEAR] } });
  game.run(on("sechs"), on("zehn"));
  assert.deepEqual([flags(game), held(game), ran(game)], [[], [1, 1, 1], [0, 0]]);
});

test("FA-E-67: speichern mit einem Ding auf der Waage, laden, weiterspielen: „balanced“ genau 1-mal", () => {
  const first = play();
  first.run(on("sechs"));
  assert.deepEqual(first.rt.dispatch({ type: "save" }), { ok: true });
  const game = play({ store: first.store, items: [] });
  assert.deepEqual(game.rt.dispatch({ type: "load" }), { ok: true });
  assert.deepEqual([flags(game), held(game), ran(game)], [["on.sechs"], [1, 0, 1], [0, 0]]);
  game.run(on("vier"));
  assert.deepEqual([flags(game), ran(game)], [["equal", "on.sechs", "on.vier"], [1, 0]]);
});

test("FA-E-67: beim Laden rechnet der Kern den Gleichstand mit den heutigen Werten neu, ohne Effekte", () => {
  const first = play();
  first.run(on("zehn"));
  first.rt.dispatch({ type: "save" });
  const loaded = (setup) => { const game = play({ store: first.store, items: [], ...setup }); game.rt.dispatch({ type: "load" }); return [flags(game), ran(game)]; };
  assert.deepEqual(loaded({}), [["equal", "on.zehn"], [1, 0]]);
  assert.deepEqual(loaded({ values: { zehn: 9 } }), [["on.zehn"], [1, 0]]);
  assert.deepEqual(loaded({ values: { zehn: 11 } }), [["on.zehn", "over"], [1, 0]]);
});

test("FA-E-67: ein Ding, das es nicht mehr gibt, kommt nicht ins Inventar zurück, und sichern geht weiter", () => {
  for (const effect of [off("zehn"), CLEAR]) {
    const first = play();
    first.run(on("zehn"), on("vier"));
    first.rt.dispatch({ type: "save" });
    const game = play({ store: first.store, items: [], values: { sechs: 6, vier: 4 } });
    game.rt.content.items.delete("zehn");
    assert.deepEqual(game.rt.dispatch({ type: "load" }), { ok: true });
    game.run(effect);
    assert.deepEqual([flags(game), held(game)], effect === CLEAR ? [[], [0, 1, 1]] : [["on.vier"], [0, 1, 0]]);
    assert.deepEqual(game.rt.dispatch({ type: "save" }), { ok: true });
  }
});

test("FA-E-67: ein Ding, das „values“ nicht mehr kennt, kommt aus alten Ständen trotzdem zurück", () => {
  for (const effect of [off("zehn"), CLEAR]) {
    const first = play();
    first.run(on("zehn"));
    first.rt.dispatch({ type: "save" });
    const game = play({ store: first.store, items: [], values: { sechs: 6 } });
    game.rt.dispatch({ type: "load" });
    game.run(effect);
    assert.deepEqual([flags(game), held(game)], [[], [1, 1, 1]]);
  }
});
