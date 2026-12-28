// Handlungszähler zur Laufzeit (FA-E-69): zählen, die Figur rückt weiter, „angekommen“ genau einmal, laden und zurücksetzen.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../content/load.ts";
import { createRuntime } from "../../runtime/runtime.ts";
import { memorySaveStore } from "../../save/saveStore.ts";
import { counter as counterSchema } from "../../schema/counter.ts";
import { room as roomSchema } from "../../schema/room.ts";

const AT = { x: 300, y: 800 };
const say = (text) => ({ type: "say", text });
const ADVANCE = { type: "advance", counter: "runde" }, RESET = { type: "resetCounter", counter: "runde" };
const place = (x, station, extra = {}) => ({
  character: "gast", x, y: 900, facing: "left", walkTo: AT, verbs: { look: [say("Ein Gast.")] },
  ...(station > 0 && { visibleIf: { flag: `counter.runde.${station}` } }), ...extra,
});
/** Vom letzten zum ersten Platz, wie es der Vertrag verlangt */
const PLACES = [place(1000, 3), place(900, 2), place(700, 1), place(500, 0)];
const roomOf = (id, characters) => roomSchema.parse({
  schemaVersion: 1, id, name: id, walkable: { outer: [[100, 700], [1800, 700], [1800, 1000], [100, 1000]] },
  depth: { far: { y: 700, scale: 1 }, near: { y: 1000, scale: 1 } }, spawns: { start: { ...AT, facing: "right" } }, characters,
  hotspots: { "hotspot-hebel": { name: "Hebel", walkTo: AT, verbs: { look: [say("Ein Hebel.")], use: [{ type: "setFlag", flag: "gezogen" }, ADVANCE] } } },
});

/** Laufzeit im Raum `saal`, der Gast hat dort `places`. `log`: Ereignisse in ihrer Reihenfolge */
function play({ places = PLACES, stations = 3, arrived = [{ type: "addItem", item: "kugel" }], figure = "gast", store = memorySaveStore() } = {}) {
  const content = emptyContentIndex();
  content.game = { schemaVersion: 1, title: "T", startRoom: "saal", startSpawn: "start", player: "lio", defaults: {}, text: { minMs: 100, msPerChar: 1 } };
  for (const id of ["lio", "gast"]) content.characters.set(id, { def: { id, name: id, speed: 300, height: 300, textColor: "#ffffff" }, file: id });
  for (const [id, characters] of [["saal", places], ["flur", []]]) content.rooms.set(id, { def: roomOf(id, characters), svg: "", file: id });
  content.counters.set("runde", { def: counterSchema.parse({ schemaVersion: 1, id: "runde", stations, arrived, ...(figure && { figure }) }), file: "runde" });
  const rt = createRuntime(content, { room: "saal", spawn: "start" }, [], store), log = [];
  rt.events.on("flagChanged", ({ flag, on }) => log.push(`${on ? "+" : "-"}${flag}`));
  rt.events.on("actorMoved", ({ actor, x, moving }) => { if (!moving) log.push(`${actor} ${x}`); });
  rt.events.on("inventoryChanged", ({ item, count }) => log.push(`${item} ${count}`));
  rt.events.on("error", ({ code }) => log.push(code));
  const settle = () => { for (let i = 0; i < 400 && (rt.busy || rt.approaching); i++) rt.tick(50); assert.equal(rt.busy, false); };
  const act = (verb = "use") => { assert.deepEqual(rt.dispatch({ type: "interact", target: "hotspot-hebel", verb }), { ok: true }); settle(); };
  const run = (...effects) => { rt.runEffects(effects); settle(); };
  return { rt, log, act, run, settle };
}
const flagsOf = ({ rt }) => [...rt.state.flags].filter((f) => f.startsWith("counter.")).sort();
const arrivals = ({ rt }) => rt.state.inventory.get("kugel") ?? 0;

test("FA-E-69: nach 2 von 3 Handlungen Station 2 und 0 Effekte, nach der 3. genau 1-mal, danach nie wieder", () => {
  const game = play();
  game.act();
  game.act();
  assert.deepEqual([flagsOf(game), arrivals(game)], [["counter.runde.1", "counter.runde.2"], 0]);
  assert.equal(game.log.findLast((e) => e.startsWith("figur-gast")), "figur-gast 900");
  game.act();
  assert.deepEqual([flagsOf(game).length, arrivals(game)], [3, 1]);
  game.act();
  assert.deepEqual([flagsOf(game).length, arrivals(game)], [3, 1]);
  assert.ok(!game.log.some((e) => e.includes(".missing") || e.startsWith("effect.")), game.log.join());
});

test("FA-E-69: erst wirkt die Handlung, dann geht die Figur, dann fällt das Flag, zuletzt läuft „angekommen“", () => {
  const game = play({ stations: 1 });
  game.act();
  assert.deepEqual(game.log, ["+gezogen", "figur-gast 700", "+counter.runde.1", "kugel 1"]);
});

test("FA-E-69: beim Platzwechsel springt die Figur nicht, sie steht vor und nach dem Flag am selben Ort", () => {
  const { rt, run } = play(), seen = [];
  rt.events.on("flagChanged", () => seen.push(rt.state.figures.get("figur-gast")));
  let before;
  rt.events.on("actorMoved", ({ actor, x, y, moving }) => { if (actor === "figur-gast" && !moving) before = [x, y]; });
  run(ADVANCE);
  assert.deepEqual([before, seen], [[700, 900], [undefined]], "die Pose verfällt, es gilt der Platz bei 700");
});

test("FA-E-69: Ansehen rückt um 0 Stationen weiter", () => {
  const game = play();
  game.act("look");
  assert.deepEqual([flagsOf(game), game.log.filter((e) => e.startsWith("figur-gast"))], [[], []]);
});

test("FA-E-69: in einem anderen Raum, sitzend, ohne eigenen Platz oder ohne Figur fällt nur das Flag", () => {
  const away = play();
  away.run({ type: "changeRoom", room: "flur", spawn: "start" }, ADVANCE);
  const seated = play({ places: [place(700, 1), place(500, 0, { rest: "bank" })] });
  seated.run(ADVANCE);
  const still = play({ places: [place(700, 2), place(500, 0)] });
  still.run(ADVANCE);
  const alone = play({ figure: "" });
  alone.run(ADVANCE);
  for (const [name, game] of Object.entries({ away, seated, still, alone })) assert.deepEqual(game.log, ["+counter.runde.1"], name);
});

test("FA-E-69: gespeichert an Station 2, geladen und weitergezählt: „angekommen“ genau 1-mal", () => {
  const store = memorySaveStore(), first = play({ store });
  first.run(ADVANCE, ADVANCE);
  assert.deepEqual(first.rt.dispatch({ type: "save" }), { ok: true });
  const second = play({ store });
  assert.deepEqual(second.rt.dispatch({ type: "load" }), { ok: true });
  second.log.length = 0;
  second.run(ADVANCE, ADVANCE);
  assert.deepEqual(second.log, ["figur-gast 1000", "+counter.runde.3", "kugel 1"], "sie geht von Station 2 los");
});

test("FA-E-69: ändert sich die Zahl der Stationen, läuft „angekommen“ in alten Ständen bei mehr ein zweites Mal, bei weniger gar nicht mehr", () => {
  /** Wie oft „angekommen“ lief: vor dem Speichern mit 3 Stationen und nach dem Laden mit `stations` */
  const reload = (steps, stations) => {
    const store = memorySaveStore(), arrived = [{ type: "clearFlag", flag: "da" }, { type: "setFlag", flag: "da" }];
    const old = play({ store, arrived }), game = play({ store, arrived, stations });
    old.run(...Array(steps).fill(ADVANCE));
    assert.deepEqual(old.rt.dispatch({ type: "save" }), { ok: true });
    assert.deepEqual(game.rt.dispatch({ type: "load" }), { ok: true });
    game.log.length = 0;
    game.run(...Array(5).fill(ADVANCE));
    return [old, game].map(({ log }) => log.filter((e) => e === "+da").length);
  };
  assert.deepEqual([reload(3, 3), reload(2, 3)], [[1, 0], [0, 1]], "gleich viele Stationen");
  assert.deepEqual(reload(3, 4), [1, 1], "mehr");
  assert.deepEqual(reload(2, 2), [0, 0], "weniger");
});

test("FA-E-69: resetCounter löscht nur die eigenen Flags, die Figur kehrt mit einem Sprung zurück, danach zählt es neu", () => {
  const game = play({ arrived: [RESET, { type: "addItem", item: "kugel" }] }), { rt } = game;
  game.run({ type: "setFlag", flag: "counter.runde-2.1" }, ADVANCE, ADVANCE);
  game.log.length = 0;
  game.run(ADVANCE);
  assert.deepEqual(game.log, ["figur-gast 1000", "+counter.runde.3", "-counter.runde.1", "-counter.runde.2", "-counter.runde.3", "kugel 1"]);
  assert.deepEqual(flagsOf(game), ["counter.runde-2.1"]);
  assert.equal(rt.state.figures.size, 0);
  game.run(ADVANCE, ADVANCE, ADVANCE);
  assert.equal(arrivals(game), 2);
});

test("FA-E-69: überspringt man eine Sequenz mit advance, steht die Figur sofort an der neuen Station", () => {
  const { rt, log } = play();
  rt.content.cutscenes.set("szene", { schemaVersion: 1, id: "szene", steps: [ADVANCE, ADVANCE] });
  rt.runEffects([{ type: "startCutscene", cutscene: "szene" }]);
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true });
  assert.equal(rt.busy, false);
  assert.deepEqual(log, ["figur-gast 700", "+counter.runde.1", "figur-gast 900", "+counter.runde.2"]);
});

test("FA-E-69: einen unbekannten Zähler meldet effect.counter-missing, die Liste läuft weiter", () => {
  const game = play();
  game.run({ type: "advance", counter: "fehlt" }, { type: "resetCounter", counter: "fehlt" }, { type: "setFlag", flag: "weiter" });
  assert.deepEqual(game.log, ["effect.counter-missing", "effect.counter-missing", "+weiter"]);
});
