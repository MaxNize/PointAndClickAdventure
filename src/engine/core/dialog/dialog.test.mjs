// Tests des Dialog-Ablaufs (FA-E-19). Akzeptanzkriterium: „Unit-Test mit Testdialog: angebotene Optionen = Optionen mit
// erfüllter Bedingung. Die Auswahl folgt `next`, `end` beendet den Dialog.“ Dazu: Zeilen als Sprechtext mit `skip`,
// Effekte an Knoten und Optionen, Befehl `choose` mit Fehlercodes, `command.busy` während des Dialogs, Spielende und
// Raumwechsel aus einer Option (dialogRoom.test.mjs). Ohne Browser, deterministisch mit `tick`.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";
import { snapshotState } from "../runtime/state.ts";
import { createEffectRunner } from "../effects/runner.ts";
import { createWorld } from "../state/world.ts";
import { startDialogAt } from "./startDialog.ts";

const set = (flag) => ({ type: "setFlag", flag });
const line = (speaker, text) => ({ speaker, text });
const start = (dialog = "test-dialog") => ({ type: "startDialog", dialog });

/** Testdialog: Optionen mit und ohne Bedingung, `next`, `end`, Effekte an Knoten und Option, Rücksprung. */
const DIALOG = {
  schemaVersion: 1,
  id: "test-dialog",
  start: "hallo",
  nodes: {
    hallo: {
      lines: [line("figur-b", "Hallo."), line("player", "Hallo, Figur B.")],
      options: [
        { id: "frage", text: "Was ist in der Kiste?", next: "kiste" },
        { id: "geheimnis", text: "Und das Geheimnis?", if: { flag: "kiste-offen" }, next: "geheimnis" },
        { id: "trank", text: "Willst du den Trank?", if: { all: [{ hasItem: "trank" }, { not: { flag: "trank-gegeben" } }] }, effects: [{ type: "removeItem", item: "trank" }, set("trank-gegeben")], next: "hallo" },
        { id: "tschuess", text: "Tschüss.", effects: [set("verabschiedet")], end: true },
      ],
    },
    kiste: {
      lines: [line("figur-b", "Ein Würfel.")],
      effects: [set("von-kiste-gehoert")],
      options: [
        { id: "danke", text: "Danke.", if: { flag: "von-kiste-gehoert" }, end: true },
        { id: "zurueck", text: "Noch etwas …", next: "hallo" },
      ],
    },
    geheimnis: { lines: [line("figur-b", "Psst.")] },
  },
};

/** Dialog, in dem keine Option angeboten wird, solange `nie` nicht gesetzt ist. */
const EMPTY = { schemaVersion: 1, id: "leer", start: "a", nodes: { a: { lines: [line("figur-b", "…")], options: [{ id: "x", text: "X", if: { flag: "nie" }, end: true }] } } };

/** Weitere Testdialoge: Option mit `wait`, mit `endGame`, mit `startDialog`. */
const one = (id, option, nodes = {}) => [id, { schemaVersion: 1, id, start: "a", nodes: { a: { lines: [line("figur-b", id)], options: [option] }, ...nodes } }];
const B = { b: { lines: [line("player", "B.")] } };
const EXTRA = [
  one("warte", { id: "w", text: "W", effects: [{ type: "wait", ms: 500 }], next: "b" }, B),
  one("ende", { id: "aus", text: "Aus", effects: [{ type: "endGame" }, set("nie")], next: "a" }),
  one("verschachtelt", { id: "noch-einer", text: "?", effects: [start("ende")], end: true }),
];

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 1 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 1000, facing: "right" } },
    hotspots: { "hotspot-kiste": { name: "Kiste", walkTo: { x: 300, y: 1000 }, verbs: { look: [{ type: "say", text: "Kiste." }] } } },
    characters: [{ character: "figur-b", x: 1400, y: 980, facing: "left", walkTo: { x: 1300, y: 980 }, verbs: { look: [] } }],
  };
  const character = (id) => [id, { def: { id, name: id, speed: 300, height: 300, textColor: "#ffffff" }, file: "" }];
  return {
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([character("figur-a"), character("figur-b")]),
    items: new Map([["trank", { def: { id: "trank", name: "Trank", description: "", type: "alchemie" }, file: "" }]]),
    dialogs: new Map([[DIALOG.id, DIALOG], [EMPTY.id, EMPTY], [LOCKED.id, LOCKED], ...EXTRA]),
    clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit. `log` sammelt Dialog-, Sprechtext-, Flag- und Fehlerereignisse in ihrer Reihenfolge. */
function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("dialogOpened", (e) => log.push(`open ${e.dialog} ${e.node}`));
  rt.events.on("dialogOptions", (e) => log.push(`options ${e.node} [${e.options.map((o) => o.id).join(",")}]`));
  rt.events.on("dialogClosed", (e) => log.push(`close ${e.dialog}`));
  rt.events.on("say", (e) => log.push(`say ${e.actor} ${e.text}`));
  rt.events.on("flagChanged", (e) => log.push(`${e.on ? "+" : "-"}${e.flag}`));
  rt.events.on("gameEnded", () => log.push("gameEnded"));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

const offered = (rt) => rt.state.dialog?.options.map((o) => o.id);
const choose = (rt, option) => rt.dispatch({ type: "choose", option });
/** Startet den Testdialog und lässt die Zeilen des Startknotens ablaufen. */
function opened(prepare = () => {}, effects = [start()]) {
  const s = setup();
  prepare(s.rt);
  s.rt.runEffects(effects);
  s.rt.tick(10_000);
  return s;
}

test("FA-E-19: angebotene Optionen = Optionen mit erfüllter Bedingung, in mehreren Zuständen", () => {
  assert.deepEqual(offered(opened().rt), ["frage", "tschuess"], "ohne Flags und Inventar: nur Optionen ohne if");
  assert.deepEqual(offered(opened((rt) => rt.setFlag("kiste-offen")).rt), ["frage", "geheimnis", "tschuess"], "flag");
  const withItem = (rt) => rt.runEffects([{ type: "addItem", item: "trank" }]);
  assert.deepEqual(offered(opened(withItem).rt), ["frage", "trank", "tschuess"], "all aus hasItem und not");
  const given = (rt) => (withItem(rt), rt.setFlag("trank-gegeben"));
  assert.deepEqual(offered(opened(given).rt), ["frage", "tschuess"], "not schlägt fehl");
  const { rt } = opened((r) => (given(r), r.setFlag("kiste-offen")));
  assert.deepEqual(rt.state.dialog.options, [
    { id: "frage", text: "Was ist in der Kiste?" }, { id: "geheimnis", text: "Und das Geheimnis?" }, { id: "tschuess", text: "Tschüss." },
  ], "Angebot mit Text in der Reihenfolge des Knotens");
});

/** Ein Knoten mit einer sperrbaren Option (`if` und `lockedIf` unabhängig) und einer freien, die `frei` braucht. */
const LOCKED = {
  schemaVersion: 1, id: "gesperrt", start: "a",
  nodes: { a: { lines: [line("figur-b", "Nun?")], options: [
    { id: "eid", text: "Ich schwöre es.", if: { flag: "gefragt" }, lockedIf: { not: { flag: "mutig" } }, effects: [set("geschworen")], end: true },
    { id: "nein", text: "Nein.", if: { flag: "frei" }, end: true },
  ] } },
};
const lockedWith = (...flags) => {
  const s = setup();
  flags.forEach((flag) => s.rt.setFlag(flag));
  s.rt.runEffects([start("gesperrt")]);
  s.log.length = 0;
  s.rt.tick(10_000);
  return s;
};

test("FA-E-46: gesperrte Option wird gezeigt und abgelehnt", () => {
  const { rt, log } = lockedWith("gefragt", "frei");
  const shown = [{ id: "eid", text: "Ich schwöre es.", locked: true }, { id: "nein", text: "Nein." }];
  assert.deepEqual(rt.state.dialog.options, shown);
  const before = snapshotState(rt.state);
  log.length = 0;
  assert.equal(choose(rt, "eid").error.code, "command.option-locked");
  assert.deepEqual(log, ["command.option-locked"], "nur der Fehler");
  assert.deepEqual(snapshotState(rt.state), before, "0 geänderte Zustandsfelder");
  assert.deepEqual(rt.state.dialog.options, shown, "die Auswahl bleibt stehen");
  assert.deepEqual(choose(rt, "nein"), { ok: true });
});

test("FA-E-46: if blendet aus, lockedIf sperrt, beides unabhängig", () => {
  const options = (...flags) => lockedWith(...flags).rt.state.dialog?.options.map((o) => `${o.id}${o.locked ? " gesperrt" : ""}`);
  assert.deepEqual(options("frei"), ["nein"], "if nicht erfüllt: nicht zu sehen, auch wenn lockedIf gilt");
  assert.deepEqual(options("frei", "gefragt"), ["eid gesperrt", "nein"]);
  assert.deepEqual(options("frei", "gefragt", "mutig"), ["eid", "nein"]);
  const { rt } = lockedWith("gefragt", "mutig");
  assert.deepEqual(choose(rt, "eid"), { ok: true });
  assert.ok(rt.state.flags.has("geschworen"));
});

test("FA-E-46: nur gesperrte Optionen beenden den Dialog", () => {
  const { rt, log } = lockedWith("gefragt");
  assert.equal(rt.state.dialog, undefined);
  assert.ok(!log.some((entry) => entry.startsWith("options")), "es gab nie eine Auswahl");
  assert.equal(rt.busy, false);
});

test("FA-E-19: Zeilen laufen als Sprechtext nacheinander, skip überspringt eine Zeile, Optionen erst danach", () => {
  const { rt, log } = setup();
  rt.runEffects([start()]);
  assert.deepEqual(log, ["open test-dialog hallo", "say figur-figur-b Hallo."]);
  assert.deepEqual(rt.state.dialog, { dialog: "test-dialog", node: "hallo", options: [] }, "Dialog offen, noch keine Optionen");
  assert.equal(rt.state.speech?.text, "Hallo.");
  rt.tick(999);
  assert.equal(log.length, 2, "erste Zeile läuft noch (minMs 1000)");
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true });
  assert.deepEqual(log.slice(2), ["say player Hallo, Figur B."], "player spricht als Spielfigur");
  rt.tick(1000);
  assert.deepEqual(log.slice(3), ["options hallo [frage,tschuess]"], "nach der letzten Zeile im selben Tick");
  assert.equal(rt.state.speech, undefined);
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true }, "skip ohne Zeile tut nichts");
  assert.deepEqual(offered(rt), ["frage", "tschuess"]);
});

test("FA-E-19: ein großer Tick spielt alle Zeilen ab und bietet die Optionen an", () => {
  const { rt, log } = setup();
  rt.runEffects([start()]);
  rt.tick(100_000);
  assert.deepEqual(log, ["open test-dialog hallo", "say figur-figur-b Hallo.", "say player Hallo, Figur B.", "options hallo [frage,tschuess]"]);
});

test("FA-E-19: Auswahl folgt next, Knoteneffekte laufen nach den Zeilen, if der Optionen gilt danach", () => {
  const { rt, log } = opened();
  log.length = 0;
  assert.deepEqual(choose(rt, "frage"), { ok: true });
  assert.deepEqual(log, ["options hallo []", "say figur-figur-b Ein Würfel."], "Angebot zurückgezogen, nächster Knoten");
  assert.equal(rt.state.dialog.node, "kiste");
  rt.tick(1000);
  assert.deepEqual(log.slice(2), ["+von-kiste-gehoert", "options kiste [danke,zurueck]"]);
  choose(rt, "zurueck");
  rt.tick(10_000);
  assert.deepEqual(rt.state.dialog.node, "hallo", "Rücksprung spielt den Knoten erneut");
  assert.deepEqual(offered(rt), ["frage", "tschuess"]);
});

test("FA-E-19: end beendet den Dialog nach den Effekten der Option, danach läuft der Rest der Effektliste", () => {
  const { rt, log } = opened(() => {}, [start(), set("danach")]);
  assert.equal(rt.busy, true, "Dialog hält die Liste an");
  log.length = 0;
  assert.deepEqual(choose(rt, "tschuess"), { ok: true });
  assert.deepEqual(log, ["options hallo []", "+verabschiedet", "close test-dialog", "+danach"], "ohne weiteren tick");
  assert.equal(rt.state.dialog, undefined);
  assert.equal(rt.busy, false);
  assert.deepEqual(choose(rt, "tschuess").error.code, "command.no-dialog", "danach kein Dialog mehr");
});

test("FA-E-19: blockierende Effekte einer Option laufen zu Ende, bevor next folgt", () => {
  const { rt, log } = opened((r) => r.runEffects([{ type: "addItem", item: "trank" }]));
  log.length = 0;
  choose(rt, "trank");
  assert.deepEqual(log, ["options hallo []", "+trank-gegeben", "say figur-figur-b Hallo."]);
  assert.equal(snapshotState(rt.state).inventory.trank, undefined, "removeItem lief");
  rt.tick(10_000);
  assert.deepEqual(offered(rt), ["frage", "tschuess"], "zurück in hallo, trank nicht mehr angeboten");

  const waiting = opened(() => {}, [start("warte")]);
  assert.deepEqual(choose(waiting.rt, "w"), { ok: true });
  assert.equal(waiting.rt.state.dialog.node, "a", "wait an der Option hält den Dialog an");
  waiting.rt.tick(499);
  assert.equal(waiting.rt.state.dialog.node, "a");
  waiting.rt.tick(1);
  assert.equal(waiting.rt.state.dialog.node, "b");
});

test("FA-E-19: Knoten ohne Optionen beendet den Dialog nach Zeilen und Effekten, ebenso ohne angebotene Option", () => {
  const { rt, log } = opened((r) => r.setFlag("kiste-offen"), [start(), set("danach")]);
  choose(rt, "geheimnis");
  rt.tick(10_000);
  assert.deepEqual(log.slice(-3), ["say figur-figur-b Psst.", "close test-dialog", "+danach"]);
  assert.equal(rt.busy, false);

  const empty = opened(() => {}, [start("leer"), set("danach")]);
  assert.deepEqual(empty.log, ["open leer a", "say figur-figur-b …", "close leer", "+danach"], "keine hängende Auswahl");
});

test("FA-E-19: choose ohne Dialog oder mit nicht angebotener Option liefert einen Fehlercode, der Zustand bleibt", () => {
  const { rt, log } = setup();
  const before = snapshotState(rt.state);
  assert.equal(choose(rt, "frage").error.code, "command.no-dialog");
  assert.deepEqual(rt.dispatch({ type: "choose" }).error.code, "command.invalid");
  rt.runEffects([start()]);
  assert.equal(choose(rt, "frage").error.code, "command.option-unknown", "während der Zeilen gibt es kein Angebot");
  rt.tick(10_000);
  for (const option of ["gibt-es-nicht", "geheimnis", "danke"]) {
    log.length = 0;
    assert.equal(choose(rt, option).error.code, "command.option-unknown", option);
    assert.deepEqual(log, ["command.option-unknown"], `${option}: nur der Fehler`);
  }
  assert.deepEqual(snapshotState(rt.state), before);
  assert.deepEqual(rt.state.dialog, { dialog: "test-dialog", node: "hallo", options: [{ id: "frage", text: "Was ist in der Kiste?" }, { id: "tschuess", text: "Tschüss." }] });
});

test("FA-E-19: während des Dialogs nimmt der Kern nur choose und skip an, andere Befehle liefern command.busy", () => {
  const { rt } = setup();
  rt.runEffects([start()]);
  const busy = (cmd) => assert.equal(rt.dispatch(cmd).error?.code, "command.busy", cmd.type);
  busy({ type: "walkTo", point: [900, 900] });
  busy({ type: "interact", target: "hotspot-kiste", verb: "look" });
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true });
  rt.tick(10_000);
  busy({ type: "walkTo", point: [900, 900] });
  assert.deepEqual(rt.state.player.path, [], "die Figur läuft nicht los");
  assert.deepEqual(choose(rt, "tschuess"), { ok: true });
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [900, 900] }), { ok: true }, "nach dem Dialog wieder frei");
});

test("FA-E-19: endGame an einer Option schließt den Dialog, danach keine Auswahl und keine Befehle mehr", () => {
  const { rt, log } = opened(() => {}, [start("ende"), set("danach")]);
  log.length = 0;
  assert.deepEqual(choose(rt, "aus"), { ok: true });
  assert.deepEqual(log, ["options a []", "gameEnded", "close ende"], "weder next noch der Rest der Liste");
  assert.equal(rt.state.dialog, undefined);
  assert.equal(rt.busy, false);
  assert.equal(choose(rt, "aus").error.code, "game.ended");
});

test("FA-E-19: startDialog meldet fehlende Dialoge und Knoten, ein zweiter Dialog startet nicht, Start an einem Knoten", () => {
  const { rt, log } = setup();
  rt.runEffects([start("gibt-es-nicht"), set("weiter")]);
  assert.deepEqual(log, ["effect.dialog-missing", "+weiter"]);

  const nested = opened(() => {}, [start("verschachtelt")]);
  nested.log.length = 0;
  choose(nested.rt, "noch-einer");
  assert.deepEqual(nested.log, ["options a []", "effect.dialog-open", "close verschachtelt"]);

  const world = createWorld(rt.state, rt.events, (apply) => apply(), () => undefined);
  const ctx = { content: rt.content, state: rt.state, events: rt.events, world };
  const spawn = () => createEffectRunner(ctx);
  assert.equal(startDialogAt(ctx, start(), spawn, "fehlt").error.code, "effect.dialog-missing");
  const at = startDialogAt(ctx, start(), spawn, "kiste");
  assert.equal(rt.state.dialog.node, "kiste", "FA-DEV-13 kann an einem Knoten starten");
  assert.equal(at.wait.advance(10_000), undefined, "wartet auf choose");
  assert.deepEqual(offered(rt), ["danke", "zurueck"]);
});
