// Gleichstand einer Waage in einem offenen Gespräch (FA-E-67): `balanced` läuft erst nach dessen Ende und dann genau einmal.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../content/load.ts";
import { createRuntime } from "../../runtime/runtime.ts";
import { room as roomSchema } from "../../schema/room.ts";
import { scale as scaleSchema } from "../../schema/scale.ts";

const on = (item) => ({ type: "putOn", scale: "probe", item }), off = (item) => ({ type: "takeOff", scale: "probe", item }), CLEAR = { type: "clearScale", scale: "probe" };
const set = (flag) => ({ type: "setFlag", flag }), talk = (dialog) => ({ type: "startDialog", dialog }), say = (text) => ({ type: "say", text });
const COUNT = { type: "addItem", item: "gleich" }, GO = { type: "changeRoom", room: "flur", spawn: "start" };
const room = (id, onEnter) => [id, { def: roomSchema.parse({
  schemaVersion: 1, id, name: id, walkable: { outer: [[100, 700], [1800, 700], [1800, 1000], [100, 1000]] },
  depth: { far: { y: 700, scale: 1 }, near: { y: 1000, scale: 1 } }, spawns: { start: { x: 300, y: 800, facing: "right" } }, hotspots: {}, onEnter,
}), svg: "", file: id }];
const ask = (id, effects, nodes = {}) => [id, { schemaVersion: 1, id, start: "a", nodes: {
  a: { lines: [{ speaker: "player", text: "Was tun?" }], options: [{ id: "tun", text: "Das.", effects, ...(nodes.b ? { next: "b" } : { end: true }) }] }, ...nodes,
} }];

/**
 * Laufzeit mit einer Waage, Ziel 10, auf der 10 + 4 liegen. Das Gespräch „wiegen“ führt mit seiner Antwort `effects` aus.
 * `log`: Ereignisse in ihrer Reihenfolge. `gleich 1` heißt: `balanced` lief zum ersten Mal.
 */
function play(effects, { balanced = [COUNT], tooMuch = [], nodes, cutscene = [] } = {}) {
  const content = emptyContentIndex();
  content.game = { schemaVersion: 1, title: "T", startRoom: "saal", startSpawn: "start", player: "lio", defaults: {}, text: { minMs: 100, msPerChar: 1 } };
  content.characters.set("lio", { def: { id: "lio", name: "lio", speed: 300, height: 300, textColor: "#ffffff" }, file: "lio" });
  for (const entry of [room("saal", []), room("flur", [set("im-flur")])]) content.rooms.set(...entry);
  for (const id of ["zehn", "vier", "gleich"]) content.items.set(id, { def: { id, name: id, type: "quest" }, file: id });
  for (const entry of [ask("wiegen", effects, nodes), ask("danach", [])]) content.dialogs.set(...entry);
  content.cutscenes.set("rahmen", { schemaVersion: 1, id: "rahmen", steps: cutscene });
  content.books.set("heft", { def: { schemaVersion: 1, id: "heft", title: "Heft", start: "1", pages: [{ label: "1", text: "Text" }] }, file: "heft" });
  content.scales.set("probe", { def: scaleSchema.parse({ schemaVersion: 1, id: "probe", target: 10, values: { zehn: 10, vier: 4 }, balanced: [], tooMuch: [] }), file: "probe" });
  const rt = createRuntime(content, { room: "saal", spawn: "start" }), log = [];
  rt.runEffects([{ type: "addItem", item: "zehn" }, { type: "addItem", item: "vier" }, on("zehn"), on("vier")]);
  content.scales.get("probe").def = { ...content.scales.get("probe").def, balanced, tooMuch };
  for (const name of ["dialogOpened", "dialogClosed"]) rt.events.on(name, ({ dialog }) => log.push(`${dialog} ${name === "dialogOpened" ? "auf" : "zu"}`));
  rt.events.on("inventoryChanged", ({ item, count }) => item === "gleich" && log.push(`gleich ${count}`));
  rt.events.on("flagChanged", ({ flag }) => flag.startsWith("scale.") || log.push(flag));
  for (const name of ["bookOpened", "bookClosed"]) rt.events.on(name, () => log.push(`heft ${name === "bookOpened" ? "auf" : "zu"}`));
  rt.events.on("error", ({ code }) => log.push(code));
  const read = () => rt.tick(200), choose = () => assert.deepEqual(rt.dispatch({ type: "choose", option: "tun" }), { ok: true });
  return { rt, log, read, choose };
}
/** Startet das Gespräch, liest den Satz, wählt die Antwort und liest den Rest. Danach ist `fertig` gesetzt. */
function weigh(effects, setup) {
  const game = play(effects, setup);
  game.rt.runEffects([talk("wiegen"), set("fertig")]);
  game.read();
  game.choose();
  for (let i = 0; i < 3; i++) game.read();
  return game;
}
const ORDER = ["wiegen auf", "wiegen zu", "gleich 1", "fertig"];

test("FA-E-67: Gleichstand durch eine Antwort: „balanced“ startet sein Gespräch nach dem Ende des ersten, 1-mal, 0 Fehler", () => {
  const game = weigh([off("vier")], { balanced: [COUNT, talk("danach")] });
  assert.deepEqual(game.log, ["wiegen auf", "wiegen zu", "gleich 1", "danach auf"], "die Liste wartet auch auf das zweite Gespräch");
  game.choose();
  assert.deepEqual(game.log.slice(4), ["danach zu", "fertig"]);
  assert.deepEqual([game.rt.busy, game.rt.dispatch({ type: "save" })], [false, { ok: true }]);
});

test("FA-E-67: Gleichstand mitten im Gespräch wartet bis zum Ende, auch über weitere Knoten und beim Auflegen", () => {
  assert.deepEqual(weigh([off("vier")], { nodes: { b: { lines: [{ speaker: "player", text: "So." }], effects: [set("weiter")] } } }).log, ["wiegen auf", "weiter", ...ORDER.slice(1)]);
  assert.deepEqual(weigh([CLEAR, on("zehn")]).log, ORDER);
  assert.deepEqual(weigh([{ type: "startCutscene", cutscene: "rahmen" }, set("weiter")], { cutscene: [off("vier")] }).log, ["wiegen auf", "weiter", ...ORDER.slice(1)], "in einer Sequenz des Gesprächs");
});

test("FA-E-67: „balanced“ entfällt, wenn der Gleichstand am Ende des Gesprächs vorbei ist, und läuft nach einem zweiten nur 1-mal", () => {
  const none = ORDER.filter((e) => e !== "gleich 1");
  for (const effects of [[off("vier"), CLEAR], [off("vier"), on("vier")], [off("vier"), off("zehn")]]) assert.deepEqual(weigh(effects).log, none);
  assert.deepEqual(weigh([off("vier"), on("vier"), off("vier"), off("zehn"), on("zehn")]).log, ORDER);
});

test("FA-E-67: schließt ein Raumwechsel das Gespräch, läuft „balanced“ im neuen Raum nach „onEnter“, genau 1-mal", () => {
  assert.deepEqual(weigh([off("vier"), GO, set("rest")]).log, ["wiegen auf", "wiegen zu", "im-flur", "rest", "gleich 1", "fertig"]);
  assert.deepEqual(weigh([off("vier"), GO, on("vier"), off("vier")]).log, ["wiegen auf", "wiegen zu", "im-flur", "gleich 1", "fertig"], "der Gleichstand nach dem Wechsel zählt, der davor nicht noch einmal");
});

test("FA-E-67: „tooMuch“ wartet nicht, es läuft auch im Gespräch sofort", () => {
  assert.deepEqual(weigh([CLEAR, on("vier"), on("zehn"), set("weiter")], { tooMuch: [set("schwer")] }).log, ["wiegen auf", "schwer", "weiter", "wiegen zu", "fertig"]);
});

test("FA-E-67: nach „endGame“ im Gespräch läuft „balanced“ nicht mehr", () => {
  assert.deepEqual(weigh([off("vier"), { type: "endGame" }]).log, ["wiegen auf", "wiegen zu"]);
});

test("FA-E-67: überspringt der Spieler die Sequenz, in der gewogen wird, ist auch „balanced“ sofort fertig", () => {
  const nodes = { b: { lines: [{ speaker: "player", text: "So." }] } }, game = play([{ type: "wait", ms: 5000 }, off("vier")], { nodes, balanced: [{ type: "walkTo", x: 1700, y: 900 }, say("Da."), COUNT], cutscene: [talk("wiegen"), set("fertig")] });
  game.rt.runEffects([{ type: "startCutscene", cutscene: "rahmen" }]);
  game.read();
  game.choose();
  assert.deepEqual(game.rt.dispatch({ type: "skip" }), { ok: true });
  assert.deepEqual([game.log, game.rt.state.player.x, game.rt.busy], [ORDER, 1700, false]);
});

const BOOK = { type: "openBook", book: "heft" }, READ = ["heft auf", "heft zu"];
/** Schließt jedes Buch, das noch kommt. Danach ruht das Spiel, es ist nichts mehr offen und Sichern geht. */
function closeBooks({ rt, read }) {
  while (rt.state.book) { assert.deepEqual(rt.dispatch({ type: "closeBook" }), { ok: true }); read(); }
  assert.deepEqual([rt.busy, rt.state.dialog, rt.dispatch({ type: "save" })], [false, undefined, { ok: true }]);
}

test("FA-E-78, FA-E-67: öffnet der Rest eines Gesprächs mit Gleichstand ein Buch, läuft „balanced“ nach dem Lesen genau 1-mal", () => {
  const cases = [
    ["Antwort", [off("vier"), BOOK], {}, ["wiegen auf", ...READ, "wiegen zu", "gleich 1", "fertig"]],
    ["nächster Knoten", [off("vier")], { nodes: { b: { lines: [], effects: [BOOK] } } }, ["wiegen auf", ...READ, "wiegen zu", "gleich 1", "fertig"]],
    ["nach einem Raumwechsel", [off("vier"), GO, BOOK, set("rest")], {}, ["wiegen auf", "wiegen zu", "im-flur", ...READ, "rest", "gleich 1", "fertig"]],
  ];
  for (const [name, effects, setup, log] of cases) {
    const game = weigh(effects, setup);
    assert.equal(game.rt.state.book?.book, "heft", name);
    assert.ok(!game.log.includes("gleich 1"), `${name}: „balanced“ wartet`);
    closeBooks(game);
    assert.deepEqual(game.log, log, name);
  }
});

test("FA-E-78, FA-E-67: „balanced“ und „tooMuch“ öffnen selbst ein Buch, nach einem Gespräch, darin und ohne", () => {
  const equal = weigh([off("vier"), BOOK], { balanced: [COUNT, BOOK, set("gelesen")] });
  closeBooks(equal);
  assert.deepEqual(equal.log, ["wiegen auf", ...READ, "wiegen zu", "gleich 1", ...READ, "gelesen", "fertig"]);
  const over = weigh([CLEAR, on("vier"), on("zehn"), set("weiter")], { tooMuch: [BOOK, set("gelesen")] });
  closeBooks(over);
  assert.deepEqual(over.log, ["wiegen auf", ...READ, "gelesen", "weiter", "wiegen zu", "fertig"]);
  const alone = play([], { balanced: [BOOK, COUNT], tooMuch: [BOOK] });
  alone.rt.runEffects([off("vier"), on("vier"), set("fertig")]);
  closeBooks(alone);
  assert.deepEqual(alone.log, [...READ, "gleich 1", ...READ, "fertig"]);
});

test("FA-E-78, FA-E-67: überspringt der Spieler die Sequenz, sind auch die Bücher zu und „balanced“ ist 1-mal gelaufen", () => {
  const game = play([{ type: "wait", ms: 5000 }, off("vier"), BOOK], { balanced: [BOOK, COUNT], cutscene: [talk("wiegen"), set("fertig")] });
  game.rt.runEffects([{ type: "startCutscene", cutscene: "rahmen" }]);
  game.read();
  game.choose();
  assert.deepEqual(game.rt.dispatch({ type: "skip" }), { ok: true });
  closeBooks(game);
  assert.deepEqual(game.log, ["wiegen auf", ...READ, "wiegen zu", ...READ, "gleich 1", "fertig"]);
});
