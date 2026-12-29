// Tests für Gegenstand anwenden (FA-E-14) und Kombinieren (FA-E-15): Befehle `useItem`, `combine` und `inspect`,
// Standardtexte, Fehlercodes, Anlaufweg, busy, Spielende und die Menüs als reine Funktionen. Ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";
import { menuFor } from "../menu.ts";
import { combination } from "./combine.ts";
import { heldClickCommand, inventoryMenu, itemPicks } from "./itemMenu.ts";

const say = (text, speaker) => (speaker ? { type: "say", text, speaker } : { type: "say", text });
const set = (flag) => ({ type: "setFlag", flag });
const add = (item) => ({ type: "addItem", item });
const remove = (item) => ({ type: "removeItem", item });
const at = (x, y) => ({ x, y });
const DEFAULTS = { look: "Nichts Besonderes.", useItem: "Das funktioniert so nicht.", give: "Das möchte ich nicht.", combine: "Das passt nicht zusammen." };

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
    hotspots: {
      "hotspot-kiste": {
        name: "Kiste", walkTo: at(600, 800), facing: "back", verbs: { look: [say("Eine Kiste.")] },
        useItem: { kugel: [set("kugel-in-kiste"), remove("kugel")] },
      },
      "hotspot-fach": { name: "Fach", visibleIf: { flag: "fach-gefunden" }, walkTo: at(900, 750), verbs: { look: [say("Ein Fach.")] } },
      // Ausgang mit Einsatzort: der Schlüssel an der Tür (FA-E-16 trifft FA-E-14)
      "hotspot-tuer": {
        name: "Tür", walkTo: at(1750, 880), exit: { room: "r", spawn: "start" }, verbs: { look: [say("Eine Tür.")] },
        useItem: { trank: [set("tuer-getraenkt")] },
      },
    },
    items: [{ item: "stein", x: 500, y: 1000, walkTo: at(500, 1000) }],
    characters: [{
      character: "figur-b", x: 1400, y: 980, facing: "left", walkTo: at(1300, 980), verbs: { look: [say("Figur B.")] },
      give: { trank: [remove("trank"), say("Danke.", "figur-b")] },
    }],
  };
  const item = (id, extra = {}) => [id, { def: { id, name: id[0].toUpperCase() + id.slice(1), description: `Ein ${id}.`, type: "alchemie", ...extra }, file: "" }];
  return {
    game: { player: "figur-a", defaults: DEFAULTS, text: { minMs: 1500, msPerChar: 70 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([
      ["figur-a", { def: { id: "figur-a", name: "Figur A", speed: 300, height: 300 }, file: "" }],
      ["figur-b", { def: { id: "figur-b", name: "Figur B", speed: 300, height: 300 }, file: "" }],
    ]),
    // Die Kombination steht nur beim Trank (Asset-Vertrag: Gegenstand).
    items: new Map([
      item("kugel"), item("stein"), item("feder"),
      item("trank", { combine: { kugel: [remove("trank"), add("feder"), set("gemischt")] } }),
    ]),
    dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit mit `items` im Inventar. `log` sammelt Fehlercodes, Flag- und Inventarwechsel und Sprechtexte. */
function setup(items = ["kugel", "trank"]) {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  rt.runEffects(items.map(add));
  const log = [];
  rt.events.on("error", (e) => log.push(e.code));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("inventoryChanged", (e) => log.push(`${e.item}=${e.count}`));
  rt.events.on("say", (e) => log.push(`${e.character}: ${e.text}`));
  return { rt, log };
}

function walkUntilStill(rt, stepMs = 50) {
  for (let i = 0; i < 10_000 && rt.state.player.path.length > 0; i++) rt.tick(stepMs);
  assert.equal(rt.state.player.path.length, 0, "Figur steht nicht");
}

const code = (r) => (r.ok ? "ok" : r.error.code);

test("FA-E-14: mit useItem-Eintrag am Hotspot: hinlaufen, drehen, dann laufen dessen Effekte (Rätsel gelöst, FA-G-02)", () => {
  const { rt, log } = setup();
  assert.deepEqual(rt.dispatch({ type: "useItem", item: "kugel", target: "hotspot-kiste" }), { ok: true });
  assert.ok(rt.state.player.path.length > 0, "Figur läuft los");
  assert.equal(rt.busy, false, "Anlaufweg zählt nicht als busy");
  rt.tick(100);
  assert.deepEqual(log, [], "unterwegs noch keine Effekte");
  walkUntilStill(rt);
  assert.deepEqual([rt.state.player.x, rt.state.player.y, rt.state.player.facing], [600, 800, "back"]);
  assert.deepEqual(log, ["+kugel-in-kiste", "kugel=0"], "removeItem im Eintrag verbraucht die Kugel");
  rt.tick(1000);
  assert.deepEqual(log, ["+kugel-in-kiste", "kugel=0"], "genau einmal");
});

test("FA-E-14: mit give-Eintrag an der Figur laufen dessen Effekte (Information per say, FA-G-08)", () => {
  const { rt, log } = setup();
  assert.deepEqual(rt.dispatch({ type: "useItem", item: "trank", target: "figur-b" }), { ok: true });
  walkUntilStill(rt);
  assert.deepEqual([rt.state.player.x, rt.state.player.y], [1300, 980]);
  assert.deepEqual(log, ["trank=0", "figur-b: Danke."]);
});

test("FA-E-14: ohne Eintrag erscheint der Standardtext aus game.json, das Inventar bleibt unverändert", () => {
  const { rt, log } = setup();
  rt.dispatch({ type: "useItem", item: "trank", target: "hotspot-kiste" });
  walkUntilStill(rt);
  assert.deepEqual(log, [`figur-a: ${DEFAULTS.useItem}`], "Hotspot ohne Eintrag für den Trank: defaults.useItem");
  rt.dispatch({ type: "skip" });
  rt.dispatch({ type: "useItem", item: "kugel", target: "stein" });
  walkUntilStill(rt);
  assert.equal(log.at(-1), `figur-a: ${DEFAULTS.useItem}`, "platzierter Gegenstand: immer defaults.useItem");
  rt.dispatch({ type: "skip" });
  rt.dispatch({ type: "useItem", item: "kugel", target: "figur-b" });
  walkUntilStill(rt);
  assert.equal(log.at(-1), `figur-b: ${DEFAULTS.give}`, "Figur ohne Eintrag: defaults.give, die Figur lehnt ab");
  assert.equal(rt.state.speech?.actor, "figur-figur-b");
  assert.deepEqual(snapshotState(rt.state).inventory, { kugel: 1, trank: 1 });
});

test("FA-E-14: Gegenstand nicht im Inventar, unbekannter Gegenstand und unbekanntes Ziel liefern Fehlercodes, nichts ändert sich", () => {
  const { rt, log } = setup(["kugel"]);
  const before = snapshotState(rt.state);
  const use = (item, target) => code(rt.dispatch({ type: "useItem", item, target }));
  assert.equal(use("trank", "hotspot-kiste"), "item.not-in-inventory");
  assert.equal(use("gibts-nicht", "hotspot-kiste"), "item.unknown");
  assert.equal(use("kugel", "hotspot-gibts-nicht"), "command.target-unknown");
  assert.equal(use("kugel", "hotspot-fach"), "command.target-unknown", "visibleIf nicht erfüllt");
  assert.equal(use("kugel", ""), "command.invalid");
  assert.deepEqual(snapshotState(rt.state), before, "die Figur läuft nicht los");
  assert.deepEqual(log, ["item.not-in-inventory", "item.unknown", "command.target-unknown", "command.target-unknown", "command.invalid"]);
});

test("FA-E-14: ein Gegenstand ohne item.json, der im Inventar liegt, bekommt den Standardtext", () => {
  const { rt, log } = setup(["e2e-unbekannt"]);
  rt.dispatch({ type: "useItem", item: "e2e-unbekannt", target: "hotspot-kiste" });
  walkUntilStill(rt);
  assert.deepEqual(log, [`figur-a: ${DEFAULTS.useItem}`]);
});

test("FA-E-14: ein neuer Befehl auf dem Anlaufweg verwirft useItem, ein Raumwechsel auch", () => {
  const { rt, log } = setup();
  rt.dispatch({ type: "useItem", item: "kugel", target: "hotspot-kiste" });
  rt.tick(100);
  rt.dispatch({ type: "walkTo", point: [600, 800] });
  walkUntilStill(rt);
  assert.deepEqual(log, [], "trotz Ankunft am selben Punkt keine Effekte");
  rt.dispatch({ type: "useItem", item: "trank", target: "figur-b" });
  rt.tick(100);
  rt.events.emit("roomEntered", { room: "r" });
  walkUntilStill(rt);
  assert.deepEqual(log, []);
});

test("FA-E-14: während eines Skripts command.busy, nach dem Spielende game.ended, beide ohne Wirkung", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "wait", ms: 300 }]);
  assert.equal(code(rt.dispatch({ type: "useItem", item: "kugel", target: "hotspot-kiste" })), "command.busy");
  assert.deepEqual(rt.state.player.path, []);
  rt.tick(300);
  rt.runEffects([{ type: "endGame" }]);
  assert.equal(code(rt.dispatch({ type: "useItem", item: "kugel", target: "hotspot-kiste" })), "game.ended");
  assert.deepEqual(rt.state.player.path, []);
  assert.deepEqual(log, ["command.busy", "game.ended"]);
});

test("FA-E-15: beide Reihenfolgen führen dieselben Effekte aus, ohne Anlaufweg", () => {
  const run = (a, b) => {
    const { rt, log } = setup();
    assert.deepEqual(rt.dispatch({ type: "combine", a, b }), { ok: true });
    assert.deepEqual(rt.state.player.path, [], "kein Anlaufweg");
    return { log, state: snapshotState(rt.state) };
  };
  const ab = run("trank", "kugel");
  const ba = run("kugel", "trank");
  assert.deepEqual(ab.log, ["trank=0", "feder=1", "+gemischt"]);
  assert.deepEqual(ba, ab);
  const c = content();
  assert.equal(combination(c, "kugel", "trank"), combination(c, "trank", "kugel"));
});

test("FA-E-15: ohne Eintrag erscheint der Standardtext, alle Gegenstände bleiben unverändert (FA-G-04)", () => {
  const { rt, log } = setup(["kugel", "trank", "stein"]);
  const before = snapshotState(rt.state);
  for (const [a, b] of [["kugel", "stein"], ["stein", "kugel"], ["stein", "trank"]]) {
    assert.deepEqual(rt.dispatch({ type: "combine", a, b }), { ok: true });
    assert.equal(rt.state.speech?.text, DEFAULTS.combine);
    rt.dispatch({ type: "skip" });
  }
  assert.deepEqual(snapshotState(rt.state), before);
  assert.deepEqual(log, Array(3).fill(`figur-a: ${DEFAULTS.combine}`));
});

test("FA-E-15: fehlender, unbekannter oder doppelter Gegenstand wird abgelehnt, busy und Spielende auch", () => {
  const { rt, log } = setup(["kugel"]);
  const combineCode = (a, b) => code(rt.dispatch({ type: "combine", a, b }));
  assert.equal(combineCode("kugel", "trank"), "item.not-in-inventory");
  assert.equal(combineCode("trank", "kugel"), "item.not-in-inventory");
  assert.equal(combineCode("kugel", "gibts-nicht"), "item.unknown");
  assert.equal(combineCode("kugel", "kugel"), "command.invalid", "a = b");
  rt.runEffects([add("trank"), { type: "wait", ms: 100 }]);
  assert.equal(combineCode("kugel", "trank"), "command.busy");
  rt.tick(100);
  rt.runEffects([{ type: "endGame" }]);
  assert.equal(combineCode("kugel", "trank"), "game.ended");
  assert.deepEqual(snapshotState(rt.state).inventory, { kugel: 1, trank: 1 });
  assert.equal(log.filter((l) => l.includes("=") && !l.startsWith("trank=1")).length, 0, "keine Inventaränderung außer dem addItem");
});

test("FA-E-14: inspect sagt die Beschreibung, ohne item.json defaults.look, nicht im Inventar: Fehler", () => {
  const { rt, log } = setup(["kugel", "e2e-unbekannt"]);
  assert.deepEqual(rt.dispatch({ type: "inspect", item: "kugel" }), { ok: true });
  assert.equal(rt.state.player.path.length, 0);
  rt.dispatch({ type: "skip" });
  rt.dispatch({ type: "inspect", item: "e2e-unbekannt" });
  rt.dispatch({ type: "skip" });
  assert.equal(code(rt.dispatch({ type: "inspect", item: "trank" })), "item.not-in-inventory");
  assert.deepEqual(log, ["figur-a: Ein kugel.", `figur-a: ${DEFAULTS.look}`, "item.not-in-inventory"]);
});

test("FA-E-14: Gegenstands-Auswahl und Inventar-Menü als reine Funktionen, unabhängig von passenden Aktionen (P-02)", () => {
  const c = content();
  const world = (inventory) => ({ room: "r", flags: new Set(), inventory: new Map(Object.entries(inventory)) });
  const full = world({ trank: 1, kugel: 2, stein: 0 });
  const pick = (item, label) => ({ kind: "pick", item, label });
  assert.deepEqual(itemPicks(c, full), [pick("trank", "Trank"), pick("kugel", "Kugel")], "Reihenfolge des Inventars, Anzahl 0 fehlt");
  assert.deepEqual(itemPicks(c, full, "trank"), [pick("kugel", "Kugel")]);
  assert.deepEqual(itemPicks(c, world({ x: 1 })), [pick("x", "x")], "ohne item.json: die ID");
  const labels = (m) => m.entries.map((e) => e.label);
  assert.deepEqual(labels(inventoryMenu(c, full, "kugel")), ["Ansehen", "Kombinieren mit …", "Benutzen mit …"]);
  assert.equal(inventoryMenu(c, full, "kugel").title, "Kugel");
  assert.deepEqual(inventoryMenu(c, full, "kugel").entries[0], { kind: "inventory", action: "inspect", label: "Ansehen" });
  assert.deepEqual(labels(inventoryMenu(c, world({ kugel: 1 }), "kugel")), ["Ansehen", "Benutzen mit …"], "allein: nichts zum Kombinieren");
  assert.equal(inventoryMenu(c, full, "stein"), undefined, "nicht im Inventar");
  assert.deepEqual(menuFor(c, full, "figur-b").entries.at(-1), { kind: "item", action: "give", label: "Geben …" });
  assert.deepEqual(heldClickCommand(c, full, "kugel", "hotspot-kiste"), { type: "useItem", item: "kugel", target: "hotspot-kiste" });
  assert.deepEqual(heldClickCommand(c, full, "kugel", "stein"), { type: "useItem", item: "kugel", target: "stein" });
  assert.equal(heldClickCommand(c, full, "kugel", undefined), undefined, "Klick ins Leere");
  assert.equal(heldClickCommand(c, full, "kugel", "hotspot-fach"), undefined, "unsichtbares Ziel");
  assert.deepEqual(heldClickCommand(c, full, "kugel", "hotspot-tuer"), { type: "useItem", item: "kugel", target: "hotspot-tuer" }, "Ausgang: useItem, nicht exit");
});

test("FA-G-16: Splitter fehlt bei Kombinieren, steht aber beim Benutzen am Ziel zur Wahl", () => {
  const c = content();
  c.items.set("splitter", { def: { id: "splitter", name: "Splitter", description: "Ein Splitter.", type: "splitter", maxCount: 2 }, file: "" });
  const world = (inventory) => ({ room: "r", flags: new Set(), inventory: new Map(Object.entries(inventory)) });
  const ids = (picks) => picks.map((p) => p.item), actions = (state, item) => inventoryMenu(c, state, item).entries.map((e) => e.action);
  const both = world({ kugel: 1, splitter: 2, trank: 1 });
  assert.deepEqual(ids(itemPicks(c, both)), ["kugel", "splitter", "trank"], "Benutzen am Ziel");
  assert.deepEqual(ids(itemPicks(c, both, "kugel")), ["trank"], "Kombinieren mit …");
  assert.deepEqual(actions(both, "splitter"), ["inspect", "hold"], "eigenes Menü ohne Kombinieren");
  assert.deepEqual(actions(both, "kugel"), ["inspect", "combine", "hold"]);
  assert.deepEqual(actions(world({ kugel: 1, splitter: 1 }), "kugel"), ["inspect", "hold"], "der Splitter allein ist kein Partner");
});

test("FA-E-14: useItem auf einen Ausgang wendet den Gegenstand an, statt den Raum zu wechseln", () => {
  const { rt, log } = setup();
  const entered = [];
  rt.events.on("roomEntered", (e) => entered.push(e.room));
  rt.dispatch({ type: "useItem", item: "trank", target: "hotspot-tuer" });
  walkUntilStill(rt);
  rt.dispatch({ type: "skip" });
  rt.dispatch({ type: "useItem", item: "kugel", target: "hotspot-tuer" });
  rt.tick(50);
  assert.deepEqual(log, ["+tuer-getraenkt", `figur-a: ${DEFAULTS.useItem}`], "Eintrag am Ausgang, sonst Standardtext");
  assert.deepEqual(entered, [], "kein Raumwechsel");
  assert.deepEqual([rt.state.player.x, rt.state.player.y], [1750, 880]);
});
