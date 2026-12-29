// Tests für FA-DEV-14 (Sequenz ab Schritt) nach dem Akzeptanzkriterium: „Erster ausgeführter Schritt = n. Zustand
// entspricht dem nach `skip` der Schritte 0 bis n−1.“ Dazu: Dialog unter den vorgespulten Schritten, Fehlercodes und
// Start hinter einem laufenden Skript (`onEnter`). Ohne Browser, deterministisch mit `tick`.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";

const B = "figur-figur-b";
/** Sprechtext von Figur B, mit `player` von der Spielfigur (ohne `speaker`). */
const say = (text, speaker = "figur-b") => (speaker === "player" ? { type: "say", text } : { type: "say", speaker, text });
const set = (flag) => ({ type: "setFlag", flag });
const start = (cutscene) => ({ type: "startCutscene", cutscene });

/** Nur Sprechtexte: Jeder Schritt ist sichtbar, solange er läuft. */
const TEXTE = [0, 1, 2, 3, 4].map((i) => say(`Schritt ${i}`));

/** Alles, was Zustand ändert: Laufen um ein Loch, Blickrichtung, Text, Flag, Inventar im `if`, Wartezeit,
 *  verschachtelte Sequenz, Animation, Laufen der Spielfigur. */
const HAUPT = [
  { type: "walkTo", character: "figur-b", x: 1000, y: 950 },
  { type: "face", character: "figur-b", facing: "front" },
  say("Fertig."),
  set("sequenz-gesehen"),
  { type: "walkTo", hotspot: "hotspot-kiste" },
  { type: "if", cond: { flag: "sequenz-gesehen" }, then: [{ type: "addItem", item: "kerze" }, { type: "wait", ms: 300 }] },
  start("innen"),
  { type: "walkTo", character: "figur-b", x: 1000, y: 720 },
  { type: "playAnimation", character: "figur-b", animation: "winken" },
  say("Ende.", "player"),
];
const INNEN = [say("Innen."), { type: "wait", ms: 200 }, set("innen-gesehen"), { type: "walkTo", x: 800, y: 900 }];

/** Dialog unter den vorgespulten Schritten (Schritt 1): Das Vorspulen bleibt an der Auswahl stehen. */
const MIT_DIALOG = [set("vorher"), { type: "startDialog", dialog: "frage" }, set("nach-dialog"), say("Schritt 3")];
const FRAGE = { schemaVersion: 1, id: "frage", start: "a", nodes: { a: { lines: [{ speaker: "figur-b", text: "Und?" }], options: [{ id: "ja", text: "Ja.", end: true }] } } };

/** Inhalt mit dem Raum `r`. `cutscenes` ergänzt oder ersetzt Sequenzen, `onEnter` läuft beim Start. */
function content(cutscenes = {}, onEnter = undefined) {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]], holes: [[[900, 780], [1100, 780], [1100, 880], [900, 880]]] },
    depth: { far: { y: 700, scale: 0.5 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
    hotspots: { "hotspot-kiste": { name: "Kiste", walkTo: { x: 600, y: 800 }, verbs: { look: [] } } },
    characters: [{ character: "figur-b", x: 1400, y: 980, facing: "left" }],
    ...(onEnter ? { onEnter } : {}),
  };
  const winken = { loop: false, duration: 0.4, views: { side: { tracks: [] }, front: { tracks: [] }, back: { tracks: [] } } };
  const character = (id, animations) => [id, { def: { id, speed: 300, height: 300, textColor: "#ffffff" }, animations, file: "" }];
  const all = { texte: TEXTE, haupt: HAUPT, innen: INNEN, "mit-dialog": MIT_DIALOG, ...cutscenes };
  return {
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([character("figur-a"), character("figur-b", { winken })]),
    items: new Map(),
    dialogs: new Map([["frage", FRAGE]]),
    clocks: new Map(), rounds: new Map(), cutscenes: new Map(Object.entries(all).map(([id, steps]) => [id, { schemaVersion: 1, id, steps }])),
  };
}

/** Laufzeit im Testraum. `log` sammelt Text, Flags, Inventar, Fehler und Sequenzgrenzen in ihrer Reihenfolge. */
function setup(c = content()) {
  const rt = createRuntime(c, { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("cutsceneStarted", (e) => log.push(`start ${e.cutscene}`));
  rt.events.on("cutsceneEnded", (e) => log.push(`end ${e.cutscene}${e.skipped ? " skipped" : ""}`));
  rt.events.on("say", (e) => log.push(`say ${e.actor} ${e.text}`));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("inventoryChanged", (e) => log.push(`${e.item}=${e.count}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

/** Zustand für den Vergleich: Snapshot plus alles Flüchtige, das eine Sequenz ändern kann. */
function fullState(state) {
  return {
    ...snapshotState(state),
    figures: [...state.figures].map(([actor, f]) => [actor, { x: f.x, y: f.y, facing: f.facing, path: [...f.path] }]).sort(),
    speech: state.speech,
    speaking: [...state.speaking],
    animating: [...state.animating],
    cutscenes: [...state.cutscenes],
    dialog: state.dialog,
  };
}

test("FA-DEV-14: erster ausgeführter Schritt = n, die Schritte davor laufen nicht in Spielzeit", () => {
  for (let n = 0; n < TEXTE.length; n++) {
    const { rt, log } = setup();
    assert.deepEqual(rt.startCutsceneAt("texte", n), { ok: true });
    assert.equal(rt.state.speech?.text, `Schritt ${n}`, `ab ${n}: Schritt ${n} läuft sofort`);
    const shown = [rt.state.speech.text];
    for (let ms = 0; rt.busy && ms < 60_000; ms += 16) {
      rt.tick(16);
      if (rt.state.speech && rt.state.speech.text !== shown.at(-1)) shown.push(rt.state.speech.text);
    }
    assert.equal(rt.busy, false, `ab ${n}: Sequenz endet`);
    assert.deepEqual(shown, TEXTE.slice(n).map((s) => s.text), `ab ${n}: sichtbar nur die Schritte ab ${n}`);
    assert.deepEqual([log[0], log.at(-1)], ["start texte", "end texte"], "eine Sequenz, nicht übersprungen");
  }
});

test("FA-DEV-14: Zustand ab Schritt n entspricht skip der Schritte 0 bis n−1, danach in jedem Tick gleich", () => {
  // Ohne Sequenzgrenzen: In der Referenz melden sich die vorgespulten Schritte vor `start haupt`, ab Schritt n danach.
  const events = (log) => log.filter((e) => !/^(start|end) (vor|haupt)/.test(e));
  for (let n = 0; n < HAUPT.length; n++) {
    const actual = setup();
    assert.deepEqual(actual.rt.startCutsceneAt("haupt", n), { ok: true });

    // Referenz: Schritte 0 bis n−1 als eigene Sequenz, gleich übersprungen, dann der Rest unter demselben Namen.
    const ref = setup(content({ vor: HAUPT.slice(0, n), haupt: HAUPT.slice(n) }));
    if (n > 0) {
      ref.rt.runEffects([start("vor")]);
      if (ref.rt.busy) assert.deepEqual(ref.rt.dispatch({ type: "skip" }), { ok: true });
      assert.equal(ref.rt.busy, false, `Referenz ${n}: vorgespult`);
    }
    ref.rt.runEffects([start("haupt")]);

    assert.deepEqual(fullState(actual.rt.state), fullState(ref.rt.state), `ab ${n}: gleich direkt nach dem Start`);
    for (let ms = 0; actual.rt.busy || ref.rt.busy; ms += 16) {
      assert.ok(ms < 60_000, `ab ${n}: Sequenz endet`);
      actual.rt.tick(16);
      ref.rt.tick(16);
      assert.deepEqual(fullState(actual.rt.state), fullState(ref.rt.state), `ab ${n}: gleich bei ${ms + 16} ms`);
    }
    assert.deepEqual(events(actual.log), events(ref.log), `ab ${n}: dieselben Ereignisse in derselben Reihenfolge`);
    assert.deepEqual([actual.log[0], actual.log.at(-1)], ["start haupt", "end haupt"], `ab ${n}: eine Sequenz, nicht übersprungen`);
  }
});

test("FA-DEV-14: ein Dialog unter den Schritten davor hält das Vorspulen an der Auswahl an, danach läuft alles normal", () => {
  const { rt, log } = setup();
  assert.deepEqual(rt.startCutsceneAt("mit-dialog", 3), { ok: true });
  assert.deepEqual([rt.state.dialog?.dialog, rt.state.dialog?.options.map((o) => o.id)], ["frage", ["ja"]], "Auswahl offen");
  assert.deepEqual(snapshotState(rt.state).flags, ["vorher"], "Schritt 2 wartet auf den Dialog");
  assert.equal(rt.state.speech, undefined, "die Dialogzeile ist vorgespult");

  assert.deepEqual(rt.dispatch({ type: "choose", option: "ja" }), { ok: true });
  assert.deepEqual(snapshotState(rt.state).flags, ["nach-dialog", "vorher"]);
  assert.equal(rt.state.speech?.text, "Schritt 3", "Schritt 3 läuft in normaler Geschwindigkeit");
  for (let ms = 0; rt.busy && ms < 60_000; ms += 16) rt.tick(16);
  assert.equal(log.at(-1), "end mit-dialog");
});

test("FA-DEV-14: unbekannte Sequenz meldet content.ref-missing, ungültiger Schritt cutscene.step-invalid, nichts startet", () => {
  const cases = [
    ["gibt-es-nicht", 0, "content.ref-missing"],
    ...[-1, TEXTE.length, 1.5, Number.NaN].map((step) => ["texte", step, "cutscene.step-invalid"]),
  ];
  for (const [cutscene, step, code] of cases) {
    const { rt, log } = setup();
    const before = fullState(rt.state);
    const result = rt.startCutsceneAt(cutscene, step);
    assert.equal(result.ok, false, `${cutscene} ab ${step}`);
    assert.equal(result.error.code, code, `${cutscene} ab ${step}: ${result.error.message}`);
    assert.deepEqual(log, [code], "auch als Ereignis error gemeldet");
    assert.equal(rt.busy, false);
    assert.deepEqual(fullState(rt.state), before, "Zustand unverändert");
  }
});

test("FA-DEV-14: läuft schon ein Skript (onEnter), startet die Sequenz danach, ab Schritt n", () => {
  const { rt, log } = setup(content({}, [say("Willkommen.", "player"), set("betreten")]));
  rt.start();
  assert.deepEqual(rt.startCutsceneAt("texte", 3), { ok: true });
  assert.deepEqual(rt.state.cutscenes, [], "wartet auf onEnter");
  assert.equal(rt.state.speech?.text, "Willkommen.");
  for (let ms = 0; rt.state.cutscenes.length === 0 && ms < 10_000; ms += 16) rt.tick(16);
  assert.equal(rt.state.speech?.text, "Schritt 3");
  assert.ok(log.indexOf("+betreten") < log.indexOf("start texte"), log.join(", "));
});

test("FA-DEV-14: skip während der Sequenz ab Schritt n spult den Rest vor und meldet skipped", () => {
  const { rt, log } = setup();
  rt.startCutsceneAt("haupt", 4);
  rt.tick(100);
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true });
  assert.equal(rt.busy, false);
  assert.equal(log.at(-1), "end haupt skipped");
  assert.deepEqual(snapshotState(rt.state).flags, ["innen-gesehen", "sequenz-gesehen"]);
});

test("FA-DEV-14: nach dem Spielende lehnt startCutsceneAt mit game.ended ab wie andere Befehle", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "endGame" }]);
  const result = rt.startCutsceneAt("texte", 1);
  assert.equal(result.error?.code, "game.ended");
  assert.deepEqual(log, ["game.ended"]);
  assert.deepEqual(rt.state.cutscenes, []);
  assert.equal(rt.busy, false);
});
