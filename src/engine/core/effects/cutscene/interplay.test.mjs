// Tests der Zwischensequenz im Zusammenspiel (FA-E-20 mit FA-E-16 Raumwechsel und FA-E-19 Dialog): Vorspulen hält an
// der Dialogauswahl an, eine Sequenz aus einer Dialogoption, `changeRoom` in der Sequenz (auch vorgespult) und der
// Schleifenzähler beim Vorspulen. Ohne Browser, deterministisch mit `tick`.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";

const B = "figur-figur-b";
const set = (flag) => ({ type: "setFlag", flag });
const start = (cutscene) => ({ type: "startCutscene", cutscene });
const walkB = (x, y) => ({ type: "walkTo", character: "figur-b", x, y });
const change = (room) => ({ type: "changeRoom", room, spawn: "start" });

const line = (text) => ({ speaker: "figur-b", text });
const DIALOGS = [
  { schemaVersion: 1, id: "frage", start: "a", nodes: {
    a: { lines: [line("Frage?")], options: [{ id: "ja", text: "Ja", effects: [set("ja")], end: true }, { id: "nein", text: "Nein", next: "b" }] },
    b: { lines: [line("Schade.")], options: [{ id: "ok", text: "Ok", end: true }] },
  } },
  { schemaVersion: 1, id: "weg", start: "a", nodes: {
    a: { lines: [line("Weg?")], options: [{ id: "gehen", text: "Gehen", effects: [change("drei")], end: true }] },
  } },
  { schemaVersion: 1, id: "mit-sequenz", start: "a", nodes: {
    a: { lines: [line("Los?")], options: [{ id: "los", text: "Los", effects: [start("kurz"), set("nach-sequenz")], end: true }] },
  } },
];
const CUTSCENES = {
  "mit-dialog": [walkB(1000, 950), { type: "startDialog", dialog: "frage" }, set("nach-dialog"), { type: "wait", ms: 300 }, walkB(1200, 1000)],
  kurz: [{ type: "say", speaker: "figur-b", text: "Kurz." }, { type: "wait", ms: 200 }, set("kurz-gesehen")],
  raumwechsel: [walkB(1000, 950), { type: "say", text: "Gehen wir." }, change("zwei"), { type: "walkTo", x: 800, y: 900 }, set("nach-wechsel")],
  "dialog-weg": [{ type: "startDialog", dialog: "weg" }, set("nach-weg")],
  schleife: [change("ping")],
  endlos: [change("hin")],
  "nach-cb": [change("cb")],
  "nach-ca": [change("ca")],
  "auf-der-stelle": [change("wa")],
};

function content() {
  const room = (id, extra = {}) => [id, { def: {
    id,
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 1 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
    ...extra,
  }, svg: "", file: `content/rooms/${id}/room.json` }];
  const character = (id) => [id, { def: { id, name: id, speed: 300, height: 300, textColor: "#ffffff" }, file: "" }];
  const pause = { type: "wait", ms: 100 };
  return {
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([
      room("r", { characters: [{ character: "figur-b", x: 1400, y: 980, facing: "left" }] }),
      room("zwei", { onEnter: [set("zwei-betreten")], characters: [{ character: "figur-b", x: 1500, y: 800, facing: "front" }] }),
      room("drei", { onEnter: [{ type: "walkTo", x: 1500, y: 1000 }] }),
      room("ping", { onEnter: [pause, change("pong")] }),
      room("pong", { onEnter: [pause, change("ping")] }),
      room("hin", { onEnter: [change("her")] }),
      room("her", { onEnter: [change("hin")] }),
      room("ca", { onEnter: [start("nach-cb")] }),
      room("cb", { onEnter: [start("nach-ca")] }),
      room("wa", { onEnter: [{ type: "walkTo", x: 300, y: 950 }, change("wb")] }),
      room("wb", { onEnter: [{ type: "walkTo", x: 300, y: 950 }, change("wa")] }),
    ]),
    characters: new Map([character("figur-a"), character("figur-b")]),
    items: new Map(),
    dialogs: new Map(DIALOGS.map((d) => [d.id, d])),
    clocks: new Map(), rounds: new Map(), cutscenes: new Map(Object.entries(CUTSCENES).map(([id, steps]) => [id, { schemaVersion: 1, id, steps }])),
  };
}

function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("cutsceneEnded", (e) => log.push(`end ${e.cutscene}${e.skipped ? " skipped" : ""}`));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("roomEntered", (e) => log.push(`room ${e.room}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

function fullState(state) {
  return {
    ...snapshotState(state),
    figures: [...state.figures].map(([actor, f]) => [actor, { x: f.x, y: f.y, facing: f.facing, path: [...f.path] }]).sort(),
    speech: state.speech, speaking: [...state.speaking], animating: [...state.animating], cutscenes: [...state.cutscenes],
    dialog: state.dialog && { dialog: state.dialog.dialog, node: state.dialog.node, options: state.dialog.options.map((o) => o.id) },
  };
}

/** Tickt in 16-ms-Schritten, bis `until` gilt (Vorgabe: nichts läuft mehr). */
function tickUntil(rt, until = () => !rt.busy) {
  for (let ms = 0; !until() && ms < 60_000; ms += 16) rt.tick(16);
  assert.ok(until(), "Bedingung erreicht");
}
const offered = (rt) => rt.state.dialog?.options.map((o) => o.id) ?? [];
const choosing = (rt) => () => offered(rt).length > 0;

test("FA-E-20: skip spult bis zur Dialogauswahl vor und hält dort an, nach choose läuft der Rest normal weiter", () => {
  const full = setup().rt;
  full.runEffects([start("mit-dialog"), set("nachher")]);
  tickUntil(full, choosing(full));
  full.dispatch({ type: "choose", option: "ja" });
  tickUntil(full);

  const { rt } = setup();
  rt.runEffects([start("mit-dialog"), set("nachher")]);
  rt.tick(100);
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true });
  const figure = rt.state.figures.get(B);
  assert.deepEqual([figure.x, figure.y, figure.path], [1000, 950, []], "Weg vor dem Dialog vorgespult");
  assert.deepEqual(offered(rt), ["ja", "nein"], "Zeile vorgespult, die Auswahl steht");
  assert.equal(rt.state.speech, undefined);
  assert.equal(rt.busy, true);
  assert.deepEqual(rt.state.cutscenes, ["mit-dialog"]);
  const atChoice = fullState(rt.state);
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true });
  rt.tick(500);
  assert.deepEqual(fullState(rt.state), atChoice, "skip und Zeit an der offenen Auswahl ändern nichts");

  assert.deepEqual(rt.dispatch({ type: "choose", option: "ja" }), { ok: true });
  assert.deepEqual(snapshotState(rt.state).flags, ["ja", "nach-dialog"], "Rest läuft sofort weiter, bis zum wait");
  rt.tick(100);
  assert.equal(rt.busy, true, "nach choose wieder normale Geschwindigkeit: wait läuft");
  rt.dispatch({ type: "skip" });
  assert.equal(rt.busy, false, "ein weiteres skip spult den Rest vor");
  assert.deepEqual(fullState(rt.state), fullState(full.state), "gleicher Zustand bei gleicher Auswahl");
});

test("FA-E-20: skip mit line beendet auch im Dialog einer Sequenz und in der Sequenz eines Dialogs nur den Satz", () => {
  const a = setup(), b = setup(), line = { type: "skip", line: true };
  a.rt.runEffects([start("mit-dialog")]);
  tickUntil(a.rt, () => a.rt.state.speech !== undefined);
  for (let i = 0; i < 3; i++) a.rt.dispatch(line);
  assert.deepEqual([a.rt.state.speech, offered(a.rt), a.rt.state.cutscenes], [undefined, ["ja", "nein"], ["mit-dialog"]], "die Auswahl steht");

  b.rt.runEffects([{ type: "startDialog", dialog: "mit-sequenz" }]);
  b.rt.dispatch(line);
  b.rt.dispatch({ type: "choose", option: "los" });
  for (let i = 0; i < 3; i++) b.rt.dispatch(line);
  assert.deepEqual([b.rt.state.speech, b.rt.state.cutscenes, b.log], [undefined, ["kurz"], []], "die Pause der Sequenz läuft noch");
  tickUntil(b.rt);
  assert.deepEqual(b.log, ["+kurz-gesehen", "end kurz", "+nach-sequenz"]);
});

test("FA-E-20: Vorspulen hält auch nach next an der nächsten Auswahl an", () => {
  const { rt } = setup();
  rt.runEffects([start("mit-dialog")]);
  rt.dispatch({ type: "skip" });
  rt.dispatch({ type: "choose", option: "nein" });
  assert.equal(rt.state.speech?.text, "Schade.", "Zeile des nächsten Knotens läuft in normaler Geschwindigkeit");
  rt.dispatch({ type: "skip" });
  assert.deepEqual(offered(rt), ["ok"]);
  rt.dispatch({ type: "choose", option: "ok" });
  rt.dispatch({ type: "skip" });
  assert.equal(rt.busy, false);
  assert.deepEqual(snapshotState(rt.state).flags, ["nach-dialog"]);
});

test("FA-E-20: Sequenz aus einer Dialogoption läuft im Dialog, skip spult sie vor, danach endet der Dialog", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "startDialog", dialog: "mit-sequenz" }]);
  rt.dispatch({ type: "skip" });
  rt.dispatch({ type: "choose", option: "los" });
  assert.deepEqual(rt.state.cutscenes, ["kurz"]);
  assert.equal(rt.state.speech?.text, "Kurz.");
  assert.equal(rt.dispatch({ type: "walkTo", point: [500, 900] }).error?.code, "command.busy");
  rt.dispatch({ type: "skip" });
  assert.deepEqual(log, ["command.busy", "+kurz-gesehen", "end kurz skipped", "+nach-sequenz"]);
  assert.equal(rt.state.dialog, undefined);
  assert.equal(rt.busy, false);
});

test("FA-E-20: changeRoom in der Sequenz: onEnter an seiner Stelle, Nebenfiguren an der Platzierung, skip = voller Ablauf", () => {
  const full = setup();
  full.rt.runEffects([start("raumwechsel"), set("nachher")]);
  let total = 0;
  for (; full.rt.busy; total += 16) full.rt.tick(16);
  assert.deepEqual(full.log, ["room zwei", "+zwei-betreten", "+nach-wechsel", "end raumwechsel", "+nachher"]);
  assert.equal(full.rt.state.room, "zwei");
  assert.equal(full.rt.state.figures.size, 0, "Pose aus dem alten Raum ist weg");
  const expected = fullState(full.rt.state);

  for (let at = 0; at < total; at += 160) {
    const { rt, log } = setup();
    rt.runEffects([start("raumwechsel"), set("nachher")]);
    for (let ms = 0; ms < at; ms += 16) rt.tick(16);
    rt.dispatch({ type: "skip" });
    assert.equal(rt.busy, false, `skip bei ${at} ms`);
    assert.deepEqual(fullState(rt.state), expected, `skip bei ${at} ms`);
    assert.deepEqual(log.filter((l) => !l.startsWith("end")), ["room zwei", "+zwei-betreten", "+nach-wechsel", "+nachher"]);
  }
});

test("FA-E-20: Schleifenzähler: zwei Räume mit wait im onEnter laufen normal weiter, beim Vorspulen endet es in effect.loop", () => {
  const { rt, log } = setup();
  rt.runEffects([start("schleife")]);
  rt.tick(1000);
  assert.equal(log.includes("effect.loop"), false, "in normaler Geschwindigkeit harmlos");
  assert.equal(rt.busy, true);
  rt.dispatch({ type: "skip" });
  assert.equal(log.filter((l) => l === "effect.loop").length, 1);
  assert.equal(rt.busy, false, "die Sequenz endet, nichts friert ein");
  assert.deepEqual(rt.state.cutscenes, []);
});

test("FA-E-20: Schleifenzähler greift auch im inneren Läufer einer Sequenz", () => {
  const { rt, log } = setup();
  rt.runEffects([start("endlos"), set("danach")]);
  assert.equal(log.filter((l) => l === "effect.loop").length, 1);
  assert.equal(rt.busy, false);
  assert.ok(log.includes("+danach"), "die aufrufende Liste läuft weiter");
});

test("FA-E-20: Schleifenzähler ohne Vorspulen: walkTo auf die eigene Position zählt nicht als Pause, Sequenzketten enden ebenfalls", () => {
  const zero = setup();
  zero.rt.runEffects([start("auf-der-stelle")]);
  assert.equal(zero.log.filter((l) => l === "effect.loop").length, 1, "walkTo ohne Weg ist keine Pause");
  assert.equal(zero.rt.busy, false, "nichts friert ein");
  const chain = setup();
  chain.rt.runEffects([start("nach-cb")]);
  assert.ok(chain.log.includes("effect.cutscene-recursive"), "die Sequenzkette endet an der Rekursionssperre");
  assert.equal(chain.rt.busy, false);
});

test("FA-E-20: Raumwechsel an einer Dialogoption schließt den Dialog, skip spult auch dessen onEnter vor", () => {
  const { rt, log } = setup();
  rt.runEffects([start("dialog-weg")]);
  rt.dispatch({ type: "skip" });
  rt.dispatch({ type: "choose", option: "gehen" });
  assert.equal(rt.state.dialog, undefined, "Dialog ist zu");
  assert.ok(rt.state.player.path.length > 0, "onEnter von drei: die Spielfigur läuft");
  rt.dispatch({ type: "skip" });
  assert.deepEqual([rt.state.room, rt.state.player.x, rt.state.player.y, rt.state.player.path], ["drei", 1500, 1000, []]);
  assert.ok(log.includes("+nach-weg"));
  assert.equal(rt.busy, false);
});
