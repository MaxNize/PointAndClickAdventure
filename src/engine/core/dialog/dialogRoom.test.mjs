// Tests zu Dialog und Raumwechsel (FA-E-19 mit FA-E-16): echtes `changeRoom` an einer Option schließt den Dialog,
// `onEnter` des Zielraums läuft, danach nimmt der Kern wieder Befehle an. Schleifen über Räume und Dialoge enden mit
// `effect.loop`, statt den Tab einzufrieren. `exit` während des Dialogs ist `command.busy`. Ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";

const set = (flag) => ({ type: "setFlag", flag });
const change = (room, spawn = "start") => ({ type: "changeRoom", room, spawn });
const start = (dialog) => ({ type: "startDialog", dialog });
const line = (speaker, text) => ({ speaker, text });

const room = (id, onEnter, extra = {}) => ({
  def: {
    id, onEnter,
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
    ...extra,
  },
  svg: "",
  file: `content/rooms/${id}/room.json`,
});

const dialog = (id, nodes) => [id, { schemaVersion: 1, id, start: "a", nodes }];
const DIALOGS = new Map([
  // Option mit echtem Raumwechsel, danach ein weiterer Effekt der Option. `b` darf nie betreten werden.
  dialog("gehen", {
    a: { lines: [line("player", "Gehen wir?")], options: [{ id: "ja", text: "Ja.", effects: [set("gegangen"), change("neben"), set("danach-im-dialog")], next: "b" }] },
    b: { lines: [line("player", "Falsch.")] },
  }),
  // Option führt in einen Raum, dessen onEnter selbst einen Dialog startet.
  dialog("weiter", { a: { lines: [line("player", "Weiter?")], options: [{ id: "ja", text: "Ja.", effects: [change("gruss-raum")], end: true }] } }),
  dialog("gruss", { a: { lines: [line("player", "Hallo, neuer Raum.")], options: [{ id: "ok", text: "OK.", effects: [set("gegruesst")], end: true }] } }),
  // Option schickt in zwei Räume, die sich per onEnter gegenseitig zurückschicken.
  dialog("kreis", { a: { lines: [line("player", "Kreis?")], options: [{ id: "ja", text: "Ja.", effects: [change("kreis-a")], end: true }] } }),
  // Sprecher fehlt im Raum, keine Optionen: endet sofort, ohne Spielzeit.
  dialog("stumm", { a: { lines: [line("figur-x", "…")] } }),
  // Sprecher fehlt, der Knoten wechselt den Raum, dessen onEnter denselben Dialog wieder startet: Rekursion ohne Pause.
  dialog("rekursiv", { a: { lines: [line("figur-x", "…")], effects: [change("rek-raum")] } }),
]);

function content() {
  const tuer = { name: "Tür", walkTo: { x: 1700, y: 900 }, exit: { room: "neben", spawn: "start" }, verbs: { look: [] } };
  return {
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([
      ["r", room("r", undefined, { hotspots: { "hotspot-tuer": tuer } })],
      ["neben", room("neben", [set("neben-betreten")])],
      ["gruss-raum", room("gruss-raum", [start("gruss"), set("nach-gruss")])],
      ["kreis-a", room("kreis-a", [change("kreis-b")])],
      ["kreis-b", room("kreis-b", [change("kreis-a")])],
      ["stumm-a", room("stumm-a", [start("stumm"), change("stumm-b")])],
      ["stumm-b", room("stumm-b", [change("stumm-a")])],
      ["rek-raum", room("rek-raum", [start("rekursiv")])],
    ]),
    characters: new Map([
      ["figur-a", { def: { id: "figur-a", speed: 300, height: 300 }, file: "" }],
      ["figur-x", { def: { id: "figur-x", speed: 300, height: 300 }, file: "" }],
    ]),
    items: new Map(), dialogs: DIALOGS, clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("dialogOpened", (e) => log.push(`open ${e.dialog}`));
  rt.events.on("dialogOptions", (e) => log.push(`options [${e.options.map((o) => o.id).join(",")}]`));
  rt.events.on("dialogClosed", (e) => log.push(`close ${e.dialog}`));
  rt.events.on("say", (e) => log.push(`say ${e.text}`));
  rt.events.on("roomEntered", (e) => log.push(`room ${e.room}`));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

/** Startet `id` mit `rest` dahinter und spielt die Zeilen ab, bis die Auswahl da ist. */
function opened(id, rest = []) {
  const s = setup();
  s.rt.runEffects([start(id), ...rest]);
  s.rt.tick(10_000);
  assert.ok(s.rt.state.dialog?.options.length, `${id}: Auswahl ist da`);
  s.log.length = 0;
  return s;
}

test("FA-E-19: changeRoom an einer Option schließt den Dialog, onEnter des Zielraums läuft, next wird nicht betreten", () => {
  const { rt, log } = opened("gehen", [set("danach")]);
  assert.deepEqual(rt.dispatch({ type: "choose", option: "ja" }), { ok: true });
  assert.deepEqual(log, [
    "options []", "+gegangen", "room neben", "close gehen", "+neben-betreten", "+danach-im-dialog", "+danach",
  ], "Dialog zu beim Raumwechsel, dann onEnter, Rest der Option, Rest der Liste");
  assert.equal(rt.state.room, "neben");
  assert.equal(rt.state.dialog, undefined, "keine hängende Auswahl");
  assert.equal(rt.busy, false);
  rt.tick(10_000);
  assert.equal(log.includes("say Falsch."), false, "next wurde nicht betreten");
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [900, 900] }), { ok: true }, "Kern nimmt wieder Befehle an");
});

test("FA-E-19: onEnter des Zielraums darf selbst einen Dialog starten, die Liste läuft nach dessen Ende weiter", () => {
  const { rt, log } = opened("weiter", [set("danach")]);
  rt.dispatch({ type: "choose", option: "ja" });
  assert.deepEqual(log, ["options []", "room gruss-raum", "close weiter", "open gruss", "say Hallo, neuer Raum."]);
  assert.equal(rt.state.dialog?.dialog, "gruss");
  rt.tick(10_000);
  assert.deepEqual(rt.dispatch({ type: "choose", option: "ok" }), { ok: true });
  assert.deepEqual(log.slice(5), ["options [ok]", "options []", "+gegruesst", "close gruss", "+nach-gruss", "+danach"]);
  assert.equal(rt.busy, false);
});

test("FA-E-19: Raumschleife aus einer Option endet mit effect.loop, der Dialog schließt, der Kern bleibt bedienbar", () => {
  const { rt, log } = opened("kreis", [set("danach")]);
  rt.dispatch({ type: "choose", option: "ja" });
  assert.equal(log.filter((e) => e === "effect.loop").length, 1);
  assert.deepEqual(log.slice(0, 3), ["options []", "room kreis-a", "close kreis"]);
  assert.equal(log.at(-1), "+danach", "der innere Läufer bricht ab, die äußere Liste läuft weiter");
  assert.equal(rt.state.dialog, undefined);
  assert.equal(rt.busy, false);
});

test("FA-E-19: ein Dialog, der sofort endet, wartet nicht: onEnter-Schleife endet mit effect.loop", () => {
  const variants = {
    "ohne tick": (rt) => rt.runEffects([change("stumm-a")]),
    "im tick nach wait": (rt) => (rt.runEffects([{ type: "wait", ms: 1 }, change("stumm-a")]), rt.tick(16)),
  };
  for (const [name, run] of Object.entries(variants)) {
    const { rt, log } = setup();
    run(rt);
    assert.equal(log.filter((e) => e === "effect.loop").length, 1, name);
    assert.ok(log.filter((e) => e === "open stumm").length > 100, `${name}: der stumme Dialog lief viele Male`);
    assert.equal(rt.state.dialog, undefined, name);
    assert.equal(rt.busy, false, name);
  }
});

test("FA-E-19: Dialoge, die sich über Knoteneffekte und onEnter selbst neu starten, enden mit effect.loop statt Stapelüberlauf", () => {
  const { rt, log } = setup();
  rt.runEffects([start("rekursiv"), set("danach")]);
  assert.equal(log.filter((e) => e === "effect.loop").length, 1);
  assert.ok(log.filter((e) => e === "open rekursiv").length > 10, "lief mehrfach verschachtelt");
  assert.equal(log.at(-1), "+danach", "die äußere Liste läuft weiter");
  assert.equal(rt.state.dialog, undefined);
  assert.equal(rt.busy, false);
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [900, 900] }), { ok: true });
});

test("FA-E-19: während des Dialogs ist exit command.busy, die Figur läuft nicht zum Ausgang", () => {
  const { rt, log } = opened("gehen");
  const result = rt.dispatch({ type: "exit", target: "hotspot-tuer" });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "command.busy");
  assert.deepEqual(rt.state.player.path, []);
  rt.tick(10_000);
  assert.equal(rt.state.room, "r");
  assert.deepEqual(log, ["command.busy"]);
  assert.deepEqual(rt.state.dialog.options.map((o) => o.id), ["ja"], "die Auswahl bleibt");
});
