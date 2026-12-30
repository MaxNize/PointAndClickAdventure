// Tests des Ladens (NF-V-03 Spielstand). Akzeptanzkriterium: „E2E-Test: speichern, neu laden, laden. Abweichende
// Zustandsfelder: 0.“ Hier ohne Browser: speichern, eine neue Laufzeit mit demselben Speicher, laden, vergleichen. Den
// Weg über localStorage und `page.reload()` prüft e2e/spielstand.spec.ts. Dazu die Prüfungen vor dem Übernehmen.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";
import { snapshotState } from "../runtime/state.ts";
import { memorySaveStore } from "./saveStore.ts";

const ROOM = (id, extra = {}) => ({
  id,
  walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
  depth: { far: { y: 700, scale: 1 }, near: { y: 1060, scale: 1 } },
  spawns: { start: { x: 300, y: 1000, facing: "right" } },
  ...extra,
});

function content() {
  const r = ROOM("r", {
    onEnter: [{ type: "setFlag", flag: "r-betreten" }],
    parts: { licht: { visibleIf: { flag: "licht-an" } } },
  });
  const n = ROOM("n", { onEnter: [{ type: "setFlag", flag: "n-betreten" }] });
  const character = (id) => [id, { def: { id, name: id, speed: 300, height: 300, textColor: "#ffffff" }, file: "" }];
  const item = (id, extra) => [id, { def: { id, name: id, description: id, ...extra }, file: "" }];
  const dialog = { schemaVersion: 1, id: "hallo", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hallo." }], options: [{ id: "x", text: "Tschüss.", end: true }] } } };
  return {
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([["r", { def: r, svg: "", file: "" }], ["n", { def: n, svg: "", file: "" }]]),
    characters: new Map([character("figur-a")]),
    items: new Map([item("trank", { type: "alchemie" }), item("kugel", { type: "quest", maxCount: 1 })]),
    dialogs: new Map([["hallo", dialog]]),
    clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
    scales: new Map(),
  };
}

/** Laufzeit wie nach dem Laden der Seite: neu angelegt, `start()` gelaufen. `log` sammelt Ereignisse. */
function boot(store) {
  const rt = createRuntime(content(), { room: "r", spawn: "start" }, [], store);
  const log = [];
  rt.events.on("error", (e) => log.push(e.code));
  rt.events.on("roomEntered", (e) => log.push(`roomEntered ${e.room}`));
  rt.events.on("flagChanged", (e) => log.push(`${e.on ? "+" : "-"}${e.flag}`));
  rt.events.on("inventoryChanged", (e) => log.push(`inventory ${e.item}=${e.count}`));
  rt.events.on("partVisibilityChanged", (e) => log.push(`part ${e.part}=${e.visible}`));
  rt.start();
  log.length = 0;
  return { rt, log };
}

const code = (result) => (result.ok ? "ok" : result.error.code);
const load = (rt) => rt.dispatch({ type: "load" });
/** Felder, in denen zwei Snapshots abweichen. */
const deviations = (a, b) => Object.keys({ ...a, ...b }).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));

/** Spielt einen Stand her: zwei Gegenstände in nicht alphabetischer Reihenfolge, Flags, anderer Raum, gelaufen. */
function played(store) {
  const { rt } = boot(store);
  rt.runEffects([{ type: "addItem", item: "trank" }, { type: "addItem", item: "kugel" }, { type: "addItem", item: "trank" }]);
  rt.setFlag("licht-an");
  rt.runEffects([{ type: "changeRoom", room: "n", spawn: "start" }]);
  rt.dispatch({ type: "walkTo", point: [1200, 800] });
  rt.tick(60_000);
  return rt;
}

test("NF-V-03: speichern, neue Laufzeit, laden: abweichende Zustandsfelder 0, Inventar in derselben Reihenfolge", () => {
  const store = memorySaveStore();
  const before = played(store);
  assert.deepEqual(before.dispatch({ type: "save" }), { ok: true });
  const saved = store.read();

  const { rt } = boot(store);
  assert.notDeepEqual(snapshotState(rt.state), snapshotState(before.state), "frische Laufzeit weicht ab");
  assert.deepEqual(load(rt), { ok: true });
  assert.deepEqual(deviations(snapshotState(rt.state), snapshotState(before.state)), []);
  assert.deepEqual([...rt.state.inventory], [["trank", 2], ["kugel", 1]], "Inventar-Reihenfolge");
  store.write("überschrieben");
  assert.deepEqual(rt.dispatch({ type: "save" }), { ok: true });
  assert.equal(store.read(), saved, "erneut gespeichert: derselbe Text");
});

test("NF-V-03: Laden meldet Flag- und Inventar-Wechsel und zuletzt roomEntered, keine Raumteile, onEnter läuft nicht", () => {
  const store = memorySaveStore(JSON.stringify({
    schemaVersion: 1, room: "r", player: { x: 500, y: 900, facing: "back" },
    inventory: [{ item: "kugel", count: 1 }], flags: ["licht-an"],
  }));
  const { rt, log } = boot(store);
  rt.runEffects([{ type: "addItem", item: "trank" }]);
  log.length = 0;
  assert.deepEqual(load(rt), { ok: true });
  assert.deepEqual(log, ["-r-betreten", "+licht-an", "inventory trank=0", "inventory kugel=1", "roomEntered r"]);
  assert.deepEqual(snapshotState(rt.state), {
    room: "r", player: { x: 500, y: 900, facing: "back", path: [] }, flags: ["licht-an"], inventory: { kugel: 1 },
  });
});

test("NF-V-03: Laden ohne Spielstand liefert load.missing, kaputter Text state.json-invalid oder state.schema", () => {
  for (const [text, expected] of [[undefined, "load.missing"], ["{kaputt", "state.json-invalid"], ['{"schemaVersion":2}', "state.schema"]]) {
    const { rt } = boot(memorySaveStore(text));
    const snap = snapshotState(rt.state);
    assert.equal(code(load(rt)), expected, String(text));
    assert.deepEqual(snapshotState(rt.state), snap, "Zustand unverändert");
  }
});

test("NF-V-03: Inhaltsprüfung: state.ref-missing, state.quest-limit, state.player-outside-walkable, Zustand unverändert", () => {
  const base = { schemaVersion: 1, room: "r", player: { x: 500, y: 900, facing: "back" }, inventory: [], flags: ["x"] };
  const cases = [
    [{ ...base, room: "fehlt" }, "state.ref-missing"],
    [{ ...base, inventory: [{ item: "fehlt", count: 1 }] }, "state.ref-missing"],
    [{ ...base, inventory: [{ item: "kugel", count: 2 }] }, "state.quest-limit"],
    [{ ...base, player: { x: 50, y: 50, facing: "back" } }, "state.player-outside-walkable"],
  ];
  for (const [saved, expected] of cases) {
    const { rt, log } = boot(memorySaveStore(JSON.stringify(saved)));
    const snap = snapshotState(rt.state);
    assert.equal(code(load(rt)), expected, JSON.stringify(saved));
    assert.deepEqual(snapshotState(rt.state), snap, "Zustand unverändert");
    assert.deepEqual(log, [expected], "nur der Fehler, keine Wechsel");
  }
});

test("NF-V-03: Laden außerhalb des Ruhezustands liefert load.busy, nach dem Spielende game.ended", () => {
  const store = memorySaveStore();
  boot(store).rt.dispatch({ type: "save" });

  const { rt } = boot(store);
  rt.runEffects([{ type: "startDialog", dialog: "hallo" }]);
  rt.tick(10_000);
  assert.equal(code(load(rt)), "load.busy", "Dialog");
  assert.ok(rt.state.dialog, "der Dialog bleibt offen");

  const walking = boot(store).rt;
  walking.dispatch({ type: "walkTo", point: [1500, 900] });
  assert.equal(code(load(walking)), "load.busy", "Laufen");
  assert.ok(walking.state.player.path.length > 0, "Weg bleibt");

  const ended = boot(store).rt;
  ended.runEffects([{ type: "endGame" }]);
  assert.equal(code(load(ended)), "game.ended");
});

test("NF-V-03: Fehler beim Lesen des Speichers liefert load.failed", () => {
  const rt = createRuntime(content(), { room: "r", spawn: "start" }, [], { read: () => { throw new Error("gesperrt"); }, write: () => {} });
  const result = load(rt);
  assert.equal(code(result), "load.failed");
  assert.match(result.error.message, /gesperrt/);
});

test("NF-V-03: Figur auf dem Rand der Fläche (Klick außerhalb): speichern, neue Laufzeit, laden, Position exakt gleich", () => {
  // Schräge Kanten, Ecken und ein Loch wie im FA-E-21-Test: Randpunkte sind keine ganzen Zahlen.
  const walkable = { outer: [[100, 100], [1700, 300], [1500, 1000], [200, 900]], holes: [[[700, 450], [1000, 430], [950, 700], [720, 680]]] };
  const edgy = () => {
    const c = content();
    const def = { ...c.rooms.get("r").def, walkable, spawns: { start: { x: 400, y: 500, facing: "right" } } };
    c.rooms.set("r", { ...c.rooms.get("r"), def });
    return c;
  };
  for (const goal of [[900, 50], [1900, 700], [50, 1050], [850, 560]]) {
    const store = memorySaveStore();
    const before = createRuntime(edgy(), { room: "r", spawn: "start" }, [], store);
    before.start();
    before.dispatch({ type: "walkTo", point: goal });
    for (let i = 0; i < 100_000 && before.state.player.path.length > 0; i++) before.tick(16);
    assert.deepEqual(before.dispatch({ type: "save" }), { ok: true }, `save ${goal}`);

    const rt = createRuntime(edgy(), { room: "r", spawn: "start" }, [], store);
    rt.start();
    assert.deepEqual(load(rt), { ok: true }, `load ${goal}`);
    assert.equal(rt.state.player.x, before.state.player.x);
    assert.equal(rt.state.player.y, before.state.player.y);
  }
});
