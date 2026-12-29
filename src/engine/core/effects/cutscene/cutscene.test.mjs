// Tests der Zwischensequenz (FA-E-20) nach dem Akzeptanzkriterium: „Schritte in Reihenfolge, Befehle außer `skip`
// während der Sequenz verworfen. Nach `skip` ist der Zustand gleich dem nach vollständigem Ablauf.“ Dazu Ereignisse,
// Verschachtelung und Fehlercodes. Ohne Browser, deterministisch mit `tick`.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";
import { clickSkips } from "./cutscene.ts";

const B = "figur-figur-b";

/** Sequenz mit allem, was Zustand ändert: Spielfigur und Nebenfigur laufen (zuletzt um ein Loch herum, ohne `face`
 *  danach), Blickrichtung, Text, Flag, Inventar in einem `if`, Wartezeit, verschachtelte Sequenz, Animation. */
const HAUPT = [
  { type: "walkTo", character: "figur-b", x: 1000, y: 950 },
  { type: "face", character: "figur-b", facing: "front" },
  { type: "say", speaker: "figur-b", text: "Fertig." },
  { type: "setFlag", flag: "sequenz-gesehen" },
  { type: "walkTo", hotspot: "hotspot-kiste" },
  { type: "if", cond: { flag: "sequenz-gesehen" }, then: [{ type: "addItem", item: "kerze" }, { type: "wait", ms: 300 }] },
  { type: "startCutscene", cutscene: "innen" },
  { type: "walkTo", character: "figur-b", x: 1000, y: 720 },
  { type: "playAnimation", character: "figur-b", animation: "winken" },
  { type: "say", text: "Ende." },
];
const INNEN = [
  { type: "say", speaker: "figur-b", text: "Innen." },
  { type: "wait", ms: 200 },
  { type: "setFlag", flag: "innen-gesehen" },
  { type: "walkTo", x: 800, y: 900 },
];

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]], holes: [[[900, 780], [1100, 780], [1100, 880], [900, 880]]] },
    depth: { far: { y: 700, scale: 0.5 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
    hotspots: { "hotspot-kiste": { name: "Kiste", walkTo: { x: 600, y: 800 }, verbs: { look: [] } } },
    characters: [{ character: "figur-b", x: 1400, y: 980, facing: "left" }],
  };
  const winken = { loop: false, duration: 0.4, views: { side: { tracks: [] }, front: { tracks: [] }, back: { tracks: [] } } };
  const character = (id, animations) => [id, { def: { id, speed: 300, height: 300, textColor: "#ffffff" }, animations, file: "" }];
  const cutscene = (id, steps) => [id, { schemaVersion: 1, id, steps }];
  return {
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([character("figur-a"), character("figur-b", { winken })]),
    items: new Map(), dialogs: new Map(),
    clocks: new Map(), rounds: new Map(), cutscenes: new Map([
      cutscene("haupt", HAUPT), cutscene("innen", INNEN),
      cutscene("selbst", [{ type: "setFlag", flag: "a" }, { type: "startCutscene", cutscene: "selbst" }, { type: "setFlag", flag: "b" }]),
      cutscene("ende", [{ type: "wait", ms: 100 }, { type: "endGame" }, { type: "setFlag", flag: "nie" }]),
    ]),
  };
}

/** Laufzeit im Testraum. `log` sammelt die Schritte der Sequenz als Text in ihrer Reihenfolge. */
function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("cutsceneStarted", (e) => log.push(`start ${e.cutscene}`));
  rt.events.on("cutsceneEnded", (e) => log.push(`end ${e.cutscene}${e.skipped ? " skipped" : ""}`));
  rt.events.on("say", (e) => log.push(`say ${e.actor} ${e.text}`));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("inventoryChanged", (e) => log.push(`${e.item}=${e.count}`));
  rt.events.on("actorActivityChanged", (e) => ["idle", "walk", "talk"].includes(e.activity) || log.push(`${e.actor}:${e.activity}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

const start = (cutscene) => ({ type: "startCutscene", cutscene });

/** Zustand für den Vergleich: Snapshot plus alles Flüchtige, das eine Sequenz ändern kann. */
function fullState(state) {
  return {
    ...snapshotState(state),
    figures: [...state.figures].map(([actor, f]) => [actor, { x: f.x, y: f.y, facing: f.facing, path: [...f.path] }]).sort(),
    speech: state.speech,
    speaking: [...state.speaking],
    animating: [...state.animating],
    cutscenes: [...state.cutscenes],
  };
}

/** Tickt in 16-ms-Schritten, bis nichts mehr läuft. */
function runOut(rt) {
  for (let ms = 0; rt.busy && ms < 60_000; ms += 16) rt.tick(16);
  assert.equal(rt.busy, false, "Sequenz endet");
}

/** Abschnitt, in dem die Sequenz gerade steht, für die Abdeckung der Sprungstellen. */
function phase(state) {
  if (state.cutscenes.length > 1) return "verschachtelt";
  if (state.speech) return "say";
  if (state.player.path.length > 0 || [...state.figures.values()].some((f) => f.path.length > 0)) return "walk";
  return state.animating.size > 0 ? "playAnimation" : "wait";
}

test("FA-E-20: Schritte laufen in Reihenfolge, verschachtelte Sequenz an ihrer Stelle, Ereignisse am Anfang und Ende", () => {
  const { rt, log } = setup();
  rt.runEffects([start("haupt"), { type: "setFlag", flag: "nachher" }]);
  assert.deepEqual(rt.state.cutscenes, ["haupt"]);
  runOut(rt);
  assert.deepEqual(log, [
    "start haupt", `say ${B} Fertig.`, "+sequenz-gesehen", "kerze=1",
    "start innen", `say ${B} Innen.`, "+innen-gesehen", "end innen",
    `${B}:winken`, "say player Ende.", "end haupt", "+nachher",
  ]);
  const figure = rt.state.figures.get(B);
  assert.deepEqual([figure.x, figure.y, figure.facing], [1000, 720, "left"], "letztes Teilstück um das Loch bestimmt die Blickrichtung");
  assert.deepEqual([rt.state.player.x, rt.state.player.y], [800, 900]);
  assert.deepEqual(rt.state.cutscenes, []);
});

test("FA-E-20: Befehle außer skip werden während der Sequenz mit command.busy verworfen, in jedem Abschnitt", () => {
  const { rt } = setup();
  rt.runEffects([start("haupt")]);
  const seen = new Set();
  for (let ms = 0; rt.busy; ms += 50) {
    seen.add(phase(rt.state));
    const before = fullState(rt.state);
    for (const cmd of [{ type: "walkTo", point: [500, 900] }, { type: "interact", target: "hotspot-kiste", verb: "look" }])
      assert.equal(rt.dispatch(cmd).error?.code, "command.busy", `${cmd.type} bei ${ms} ms`);
    assert.deepEqual(fullState(rt.state), before, "verworfene Befehle ändern nichts");
    rt.tick(50);
  }
  assert.deepEqual([...seen].sort(), ["playAnimation", "say", "verschachtelt", "wait", "walk"]);
  assert.equal(rt.dispatch({ type: "walkTo", point: [500, 900] }).ok, true, "nach der Sequenz wieder angenommen");
});

test("FA-E-20: nach skip ist der Zustand gleich dem nach vollständigem Ablauf, an jeder Stelle übersprungen", () => {
  const full = setup();
  full.rt.runEffects([start("haupt"), { type: "setFlag", flag: "nachher" }]);
  let total = 0;
  for (; full.rt.busy; total += 16) full.rt.tick(16);
  const expected = fullState(full.rt.state);
  assert.ok(total > 3000, `Sequenz läuft ${total} ms`);

  const seen = new Set();
  for (let at = 0; at < total; at += 80) {
    const { rt, log } = setup();
    rt.runEffects([start("haupt"), { type: "setFlag", flag: "nachher" }]);
    for (let ms = 0; ms < at; ms += 16) rt.tick(16);
    seen.add(phase(rt.state));
    assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true });
    assert.equal(rt.busy, false, `nach skip bei ${at} ms läuft nichts mehr`);
    assert.deepEqual(fullState(rt.state), expected, `skip bei ${at} ms`);
    assert.ok(log.includes("end haupt skipped"), `cutsceneEnded mit skipped bei ${at} ms`);
    rt.tick(1000);
    assert.deepEqual(fullState(rt.state), expected, `skip bei ${at} ms, eine Sekunde später`);
  }
  assert.deepEqual([...seen].sort(), ["playAnimation", "say", "verschachtelt", "wait", "walk"], "alle Abschnitte übersprungen");
});

test("FA-E-20: skip ohne Sequenz bleibt wie bisher: nur der Sprechtext endet, wait und walkTo laufen weiter", () => {
  const { rt } = setup();
  rt.runEffects([{ type: "wait", ms: 500 }, { type: "walkTo", x: 800, y: 900 }, { type: "setFlag", flag: "fertig" }]);
  rt.dispatch({ type: "skip" });
  assert.equal(rt.busy, true, "wait lässt sich ohne Sequenz nicht überspringen");
  rt.tick(500);
  rt.dispatch({ type: "skip" });
  assert.equal(rt.state.player.path.length > 0, true, "walkTo lässt sich ohne Sequenz nicht überspringen");
  runOut(rt);
  assert.deepEqual(snapshotState(rt.state).flags, ["fertig"]);
});

test("FA-E-20: skip mit line beendet in der Sequenz nur den laufenden Satz, auch in der verschachtelten, sonst nichts", () => {
  const full = setup(), { rt, log } = setup(), seen = new Set();
  const list = [start("haupt"), { type: "setFlag", flag: "nachher" }];
  full.rt.runEffects(list);
  runOut(full.rt);
  rt.runEffects(list);
  for (let ms = 0; rt.busy; ms += 16) {
    const at = phase(rt.state), { speech } = rt.state, before = fullState(rt.state);
    seen.add(at);
    for (let n = 0; n < 3; n++) assert.deepEqual(rt.dispatch({ type: "skip", line: true }), { ok: true });
    if (speech) assert.notEqual(rt.state.speech, speech, `Satz endet bei ${ms} ms`);
    else assert.deepEqual(fullState(rt.state), before, `${at} bei ${ms} ms: nichts passiert`);
    rt.tick(16);
  }
  assert.deepEqual([...seen].sort(), ["playAnimation", "say", "verschachtelt", "wait", "walk"]);
  assert.deepEqual(fullState(rt.state), fullState(full.rt.state));
  assert.deepEqual(log, full.log, "dieselben Schritte in derselben Reihenfolge, nichts gilt als übersprungen");
});

test("FA-E-18: skip mit line beendet einen Satz ohne Sequenz wie skip, andere Werte lehnt der Kern ab", () => {
  const { rt } = setup();
  rt.runEffects([{ type: "say", text: "Hallo." }, { type: "wait", ms: 500 }]);
  rt.dispatch({ type: "skip", line: true });
  assert.deepEqual([rt.state.speech, rt.busy], [undefined, true]);
  assert.equal(rt.dispatch({ type: "skip", line: false }).error?.code, "command.invalid");
});

test("FA-E-20: ein Klick schickt skip während Sprechtext oder Sequenz, sonst nicht", () => {
  const { rt } = setup();
  assert.equal(clickSkips(rt.state), false);
  rt.runEffects([start("haupt")]);
  assert.equal(clickSkips(rt.state), true, "Sequenz läuft, Figur B läuft noch, kein Text");
  runOut(rt);
  assert.equal(clickSkips(rt.state), false);
});

test("FA-E-20: unbekannte Sequenz meldet effect.cutscene-unknown, die Liste läuft weiter", () => {
  const { rt, log } = setup();
  rt.runEffects([start("gibt-es-nicht"), { type: "setFlag", flag: "weiter" }]);
  assert.deepEqual(log, ["effect.cutscene-unknown", "+weiter"]);
  assert.equal(rt.busy, false);
});

test("FA-E-20: eine Sequenz, die sich selbst startet, meldet effect.cutscene-recursive und läuft weiter", () => {
  const { rt, log } = setup();
  rt.runEffects([start("selbst")]);
  assert.deepEqual(log, ["start selbst", "+a", "effect.cutscene-recursive", "+b", "end selbst"]);
  assert.equal(rt.busy, false);
});

test("FA-E-20: endGame in einer Sequenz beendet sie, nichts hängt, danach nimmt der Kern nichts mehr an", () => {
  for (const skip of [false, true]) {
    const { rt, log } = setup();
    rt.runEffects([start("ende"), { type: "setFlag", flag: "nie-danach" }]);
    if (skip) rt.dispatch({ type: "skip" });
    else rt.tick(100);
    assert.equal(rt.state.ended, true);
    assert.equal(rt.busy, false);
    assert.deepEqual(rt.state.cutscenes, []);
    assert.ok(!log.includes("+nie") && !log.includes("+nie-danach"), log.join(", "));
    assert.equal(rt.dispatch({ type: "skip" }).error?.code, "game.ended");
  }
});
