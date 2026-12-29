// Tests des Spielstands (FA-E-21 Speichern). Akzeptanzkriterium: „Gespeicherter Zustand besteht die Schemaprüfung mit
// 0 Fehlern. Speichern während eines Dialogs liefert `save.busy`.“ Den Weg über localStorage im Browser prüft
// e2e/speichern.spec.ts. Ohne Browser, mit dem Speicher im Arbeitsspeicher, deterministisch mit `tick`.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";
import { savedState } from "../schema/state.ts";
import { checkSavedState } from "./checkState.ts";
import { atRest, toSavedState } from "./saveState.ts";
import { memorySaveStore } from "./saveStore.ts";

const line = (speaker, text) => ({ speaker, text });

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 1 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 1000, facing: "right" } },
    hotspots: { "hotspot-kiste": { name: "Kiste", walkTo: { x: 1500, y: 1000 }, verbs: { open: [{ type: "setFlag", flag: "kiste-offen" }] } } },
    characters: [{ character: "figur-b", x: 1400, y: 980, facing: "left" }],
  };
  const character = (id) => [id, { def: { id, name: id, speed: 300, height: 300, textColor: "#ffffff" }, file: "" }];
  const item = (id, extra) => [id, { def: { id, name: id, description: id, ...extra }, file: "" }];
  const dialog = { schemaVersion: 1, id: "hallo", start: "a", nodes: { a: { lines: [line("figur-b", "Hallo.")], options: [{ id: "x", text: "Tschüss.", end: true }] } } };
  return {
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([character("figur-a"), character("figur-b")]),
    items: new Map([item("trank", { type: "alchemie" }), item("kugel", { type: "quest", maxCount: 1 })]),
    dialogs: new Map([["hallo", dialog]]),
    clocks: new Map(), rounds: new Map(), cutscenes: new Map([["szene", { schemaVersion: 1, id: "szene", steps: [{ type: "wait", ms: 500 }] }]]),
  };
}

/** Laufzeit mit Speicher im Arbeitsspeicher. `errors` sammelt die Codes aller `error`-Ereignisse. */
function setup(initial) {
  const store = memorySaveStore(initial);
  const rt = createRuntime(content(), { room: "r", spawn: "start" }, [], store);
  const errors = [];
  rt.events.on("error", (e) => errors.push(e.code));
  rt.start();
  return { rt, store, errors };
}

const code = (result) => (result.ok ? "ok" : result.error.code);
const save = (rt) => rt.dispatch({ type: "save" });

test("FA-E-21: Speichern im Ruhezustand schreibt einen Spielstand, der die Schemaprüfung mit 0 Fehlern besteht", () => {
  const { rt, store } = setup();
  rt.runEffects([{ type: "addItem", item: "trank" }, { type: "addItem", item: "kugel" }, { type: "addItem", item: "trank" }]);
  rt.setFlag("kiste-offen");
  rt.setFlag("b-flag");
  assert.deepEqual(save(rt), { ok: true });

  const parsed = savedState.safeParse(JSON.parse(store.read()));
  assert.deepEqual(parsed.error?.issues ?? [], [], "Schemafehler");
  assert.deepEqual(parsed.data, {
    schemaVersion: 1,
    room: "r",
    player: { x: 300, y: 1000, facing: "right" },
    inventory: [{ item: "trank", count: 2 }, { item: "kugel", count: 1 }],
    flags: ["b-flag", "kiste-offen"],
  });
});

test("FA-E-21: Inventar im Spielstand in Inventar-Reihenfolge, nicht alphabetisch", () => {
  const { rt, store } = setup();
  rt.runEffects([{ type: "addItem", item: "trank" }, { type: "addItem", item: "kugel" }]);
  save(rt);
  assert.deepEqual(JSON.parse(store.read()).inventory.map((e) => e.item), ["trank", "kugel"]);
});

test("FA-E-21: Speichern während eines Dialogs liefert save.busy, der alte Spielstand bleibt", () => {
  const { rt, store, errors } = setup("alt");
  rt.runEffects([{ type: "startDialog", dialog: "hallo" }]);
  assert.equal(code(save(rt)), "save.busy", "während der Zeilen");
  rt.tick(10_000);
  assert.deepEqual(rt.state.dialog.options.map((o) => o.id), ["x"], "Auswahl offen");
  assert.equal(code(save(rt)), "save.busy", "während der Auswahl");
  assert.equal(store.read(), "alt");
  assert.deepEqual(errors, ["save.busy", "save.busy"], "als Ereignis error gemeldet");

  rt.dispatch({ type: "choose", option: "x" });
  rt.tick(10_000);
  assert.deepEqual(save(rt), { ok: true }, "nach dem Dialog wieder Ruhezustand");
});

test("FA-E-21: Speichern während einer Zwischensequenz oder eines Skripts liefert save.busy", () => {
  const { rt, store } = setup();
  rt.runEffects([{ type: "startCutscene", cutscene: "szene" }]);
  assert.equal(code(save(rt)), "save.busy", "Zwischensequenz");
  rt.tick(1000);
  rt.runEffects([{ type: "wait", ms: 500 }]);
  assert.equal(code(save(rt)), "save.busy", "Skript");
  assert.equal(store.read(), undefined);
});

test("FA-E-21: Speichern während des Laufens liefert save.busy und bricht den Anlaufweg nicht ab", () => {
  const { rt, store } = setup();
  assert.deepEqual(rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" }), { ok: true });
  const path = structuredClone(rt.state.player.path);
  assert.equal(code(save(rt)), "save.busy");
  assert.deepEqual(rt.state.player.path, path, "Weg unverändert");
  assert.equal(store.read(), undefined);
  rt.tick(60_000);
  assert.ok(rt.state.flags.has("kiste-offen"), "vorgemerkte Aktion läuft bei Ankunft");
  assert.deepEqual(save(rt), { ok: true });
});

test("FA-E-21: im Fehlerraum eines ungültigen Raums liefert Speichern state.ref-missing, der gute Spielstand bleibt", () => {
  const store = memorySaveStore();
  const errors = [{ code: "content.schema", file: "content/rooms/kaputt/room.json", message: "kaputt" }];
  const rt = createRuntime(content(), { room: "r", spawn: "start" }, errors, store);
  rt.start();
  assert.deepEqual(save(rt), { ok: true });
  const good = store.read();
  rt.runEffects([{ type: "changeRoom", room: "kaputt", spawn: "start" }]);
  assert.equal(rt.state.room, "kaputt", "der ungültige Raum ist betreten");
  const result = save(rt);
  assert.equal(code(result), "state.ref-missing");
  assert.match(result.error.message, /^Speichern abgelehnt: /);
  assert.equal(store.read(), good);
});

test("FA-E-21: Inventar über der Höchstmenge liefert beim Speichern state.quest-limit", () => {
  const { rt, store } = setup();
  rt.state.inventory.set("kugel", 2); // nur über einen Inhaltswechsel denkbar, hier direkt gesetzt
  assert.equal(code(save(rt)), "state.quest-limit");
  assert.equal(store.read(), undefined);
});

test("FA-E-21: atRest prüft Skript, Dialog, Zwischensequenz und Weg", () => {
  const rest = { dialog: undefined, cutscenes: [], player: { path: [] } };
  assert.equal(atRest(false, rest), true);
  assert.equal(atRest(true, rest), false, "busy");
  assert.equal(atRest(false, { ...rest, dialog: { dialog: "d", node: "a", options: [] } }), false, "Dialog");
  assert.equal(atRest(false, { ...rest, cutscenes: ["szene"] }), false, "Zwischensequenz");
  assert.equal(atRest(false, { ...rest, player: { path: [[1, 2]] } }), false, "Weg");
  assert.equal(atRest(false, rest, true), false, "vorgemerkte Aktion");
});

test("FA-E-21: Fehler des Speichers liefert save.failed", () => {
  const rt = createRuntime(content(), { room: "r", spawn: "start" }, [], { read: () => undefined, write: () => { throw new Error("voll"); } });
  const result = save(rt);
  assert.equal(code(result), "save.failed");
  assert.match(result.error.message, /voll/);
});

test("FA-E-21: Speichern nach dem Spielende liefert game.ended", () => {
  const { rt, store } = setup();
  rt.runEffects([{ type: "endGame" }]);
  assert.equal(code(save(rt)), "game.ended");
  assert.equal(store.read(), undefined);
});

test("FA-E-21: toSavedState enthält nur die Felder des Zustandsformats", () => {
  const { rt } = setup();
  rt.speak("player", 1000);
  assert.deepEqual(Object.keys(toSavedState(rt.state)).sort(), ["flags", "inventory", "player", "room", "schemaVersion"]);
  assert.deepEqual(Object.keys(toSavedState(rt.state).player).sort(), ["facing", "x", "y"]);
});

test("FA-E-21: Schema lehnt doppelte Gegenstände, doppelte Flags und Anzahl 0 ab", () => {
  const base = { schemaVersion: 1, room: "r", player: { x: 1, y: 2, facing: "left" }, inventory: [], flags: [] };
  assert.equal(savedState.safeParse(base).success, true);
  const bad = [
    { ...base, inventory: [{ item: "a", count: 1 }, { item: "a", count: 1 }] },
    { ...base, flags: ["a", "a"] },
    { ...base, inventory: [{ item: "a", count: 0 }] },
    { ...base, player: { x: 1, y: 2, facing: "left", path: [] } },
  ];
  for (const s of bad) assert.equal(savedState.safeParse(s).success, false, JSON.stringify(s));
});

test("FA-E-21: Figur nach Klick außerhalb steht auf dem Rand der Fläche, Speichern gelingt ohne state.player-outside-walkable", () => {
  // Schräge Kanten, Ecken und ein Loch: Randpunkte sind hier keine ganzen Zahlen.
  const walkable = { outer: [[100, 100], [1700, 300], [1500, 1000], [200, 900]], holes: [[[700, 450], [1000, 430], [950, 700], [720, 680]]] };
  const goals = [[900, 50], [1900, 700], [50, 1050], [1800, 250], [850, 560], [1050, 600]];
  for (const stepMs of [16, 600_000]) {
    for (const goal of goals) {
      const c = content();
      const def = { ...c.rooms.get("r").def, walkable, spawns: { start: { x: 400, y: 500, facing: "right" } }, hotspots: {}, characters: [] };
      c.rooms.set("r", { ...c.rooms.get("r"), def });
      const store = memorySaveStore();
      const rt = createRuntime(c, { room: "r", spawn: "start" }, [], store);
      rt.start();
      assert.deepEqual(rt.dispatch({ type: "walkTo", point: goal }), { ok: true }, `walkTo ${goal}`);
      for (let i = 0; i < 100_000 && rt.state.player.path.length > 0; i++) rt.tick(stepMs);
      const at = `${goal} (${stepMs} ms) → ${rt.state.player.x}, ${rt.state.player.y}`;
      assert.deepEqual(save(rt), { ok: true }, at);
      assert.equal(checkSavedState(c, JSON.parse(store.read())), undefined, at);
    }
  }
});
