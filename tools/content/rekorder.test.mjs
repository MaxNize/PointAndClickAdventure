// Tests zum Lösungsweg-Rekorder (FA-DEV-11). Akzeptanzkriterium: „Aufzeichnung ohne Browser abspielen: abweichende
// Zustandsfelder gegenüber dem aufgezeichneten Endzustand: 0.“ Die Aufnahme läuft wie im Browser: Zeit in
// unregelmäßigen Frames, Befehle auch während die Spielfigur läuft. Abgespielt wird mit tools/content/demoPlay.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { loadContent } from "../../src/engine/core/content/load.ts";
import { command } from "../../src/engine/core/runtime/commands.ts";
import { createRuntime } from "../../src/engine/core/runtime/runtime.ts";
import { snapshotState } from "../../src/engine/core/runtime/state.ts";
import { recordWalkthrough } from "../../src/engine/core/walkthrough/recorder.ts";
import { atRest, toCommand, toStep } from "../../src/engine/core/walkthrough/steps.ts";
import { repoRoot } from "../check/docs/lib.mjs";
import { playWalkthrough, WALKTHROUGH_FILE } from "./demoPlay.mjs";
import { readContent } from "./readContent.mjs";

const DEMO = path.join(repoRoot(), "demo");
const demoFiles = () => structuredClone(readContent(DEMO).files);

/** Spiel wie im Browser: Laufzeit am Startraum, Rekorder vor dem ersten Befehl, Frames mit wechselnder Länge. */
function live(files = demoFiles()) {
  const { content, errors } = loadContent(files);
  const rt = createRuntime(content, { room: content.game.startRoom, spawn: content.game.startSpawn }, errors);
  const recorder = recordWalkthrough(rt);
  rt.start();
  let seed = 7;
  const frame = () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    rt.tick(4 + (seed % 37)); // 4 bis 40 ms, wie requestAnimationFrame mit Rucklern
  };
  const frames = (n) => {
    for (let i = 0; i < n; i++) frame();
  };
  /** Wie ein Spieler, der wartet: Frames bis zur Ruhe, mit `untilBusy` schon bis ein Skript läuft. */
  const wait = (untilBusy = false) => {
    for (let i = 0; i < 100_000; i++) {
      if (atRest(rt) || (untilBusy && rt.busy)) return;
      frame();
    }
    assert.fail("Laufzeit kommt nicht zur Ruhe");
  };
  wait(); // onEnter des Startraums, wie der Abspieler vor dem ersten Schritt
  return { rt, recorder, files, frames, wait };
}

const ok = (result) => assert.deepEqual(result, { ok: true });
const walking = (rt) => rt.state.player.path.length > 0;

/** Pfade aller Blätter von `a` und `b`, deren Werte sich unterscheiden (z. B. `player.x`, `flags`). */
function differingFields(a, b, prefix = "") {
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  if (!isObj(a) || !isObj(b)) return JSON.stringify(a) === JSON.stringify(b) ? [] : [prefix || "."];
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  return keys.flatMap((k) => differingFields(a[k], b[k], prefix ? `${prefix}.${k}` : k));
}

/** Spielt die Aufnahme ohne Browser ab und liefert die abweichenden Felder gegenüber dem aufgezeichneten Endzustand. */
function replay({ recorder, files }, { complete }) {
  const rec = recorder.recording();
  assert.equal(rec.atRest, true, "Aufnahme endet in Ruhe");
  assert.deepEqual(rec.untracked, []);
  const result = playWalkthrough(files, rec.walkthrough);
  if (complete) assert.equal(result.failure, undefined, result.failure?.message);
  else assert.equal(result.failure?.code, "walkthrough.unsolvable", result.failure?.message); // nur das Spielende fehlt
  return { rec, result, diff: differingFields(result.state, rec.state) };
}

/** Störungen, wie sie ein Spieler macht, während die Figur zu `cmd` läuft, ohne den Weg durchs Spiel zu ändern. */
function disturb({ rt, frames }, cmd, i) {
  frames(2);
  if (i % 3 === 0 && walking(rt)) ok(rt.dispatch(cmd)); // Doppelklick: neuer Weg ab hier
  if (i % 3 === 1 && walking(rt)) {
    // Gescheiterter Befehl verwirft die Aktion, die Figur läuft weiter. Danach derselbe Befehl noch einmal.
    assert.equal(rt.dispatch({ type: "inspect", item: "gibt-es-nicht" }).ok, false);
    frames(3);
    ok(rt.dispatch(cmd));
  }
  if (i % 3 === 2) ok(rt.dispatch({ type: "skip" })); // kein Skript: ändert nichts
}

/** Ein Klick, solange ein Skript läuft: `command.busy`. Liefert 1, wenn er kam. */
function clickWhileBusy({ rt }) {
  if (!rt.busy || rt.state.ended) return 0;
  assert.equal(rt.dispatch({ type: "walkTo", point: [800, 1000] }).error?.code, "command.busy");
  return 1;
}

test("FA-DEV-11: Demo im Browser-Takt mit Unterbrechungen aufgezeichnet, ohne Browser abgespielt: 0 abweichende Zustandsfelder", () => {
  const session = live();
  const { steps } = readContent(DEMO).files[WALKTHROUGH_FILE];
  let busyRejected = 0;
  for (const [i, step] of steps.entries()) {
    const cmd = toCommand(step).command;
    ok(session.rt.dispatch(cmd));
    if (walking(session.rt)) disturb(session, cmd, i);
    session.wait(steps[i + 1]?.do === "skip");
    busyRejected += clickWhileBusy(session);
  }
  const { rec, result, diff } = replay(session, { complete: true });
  assert.equal(result.ended, true);
  assert.deepEqual(diff, [], "abweichende Zustandsfelder");
  // Die Störungen kamen an: umgeschriebene Schritte und abgelehnte Befehle.
  assert.ok(rec.walkthrough.steps.filter((s) => s.do === "walkTo").length >= 5, "umgeschriebene Schritte");
  assert.ok(busyRejected > 0, "command.busy während eines Skripts");
});

test("FA-DEV-11: unterbrochener Ausgang wird walkTo auf die Unterbrechungsstelle, kein Raumwechsel beim Abspielen", () => {
  const session = live();
  const { rt, frames, wait } = session;
  ok(rt.dispatch({ type: "exit", target: "hotspot-tuer-galerie" }));
  frames(5);
  ok(rt.dispatch({ type: "walkTo", point: [300, 1000] })); // Spieler klickt um, bevor die Figur ankommt
  wait();
  const { rec, diff } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.equal(rec.state.room, "foyer");
  assert.equal(rec.walkthrough.steps[0].do, "walkTo");
  assert.deepEqual(rec.walkthrough.steps[1], { do: "walkTo", x: 300, y: 1000 });
  // Ohne Umschreiben (Befehle so, wie sie kamen) wechselte das Abspielen den Raum: Der Test ist nicht trivial.
  const naive = playWalkthrough(session.files, { schemaVersion: 1, steps: [{ do: "exit", target: "hotspot-tuer-galerie" }, rec.walkthrough.steps[1]] });
  assert.notEqual(naive.state.room, rec.state.room);
});

test("FA-DEV-11: Weg mitten im Laufen umgelenkt: Position und Blickrichtung gleich", () => {
  const session = live();
  const { rt, frames, wait } = session;
  ok(rt.dispatch({ type: "walkTo", point: [1700, 760] }));
  frames(9);
  ok(rt.dispatch({ type: "walkTo", point: [600, 900] }));
  frames(4);
  ok(rt.dispatch({ type: "walkTo", point: [700, 1040] }));
  wait();
  const { diff, rec } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.deepEqual(rec.walkthrough.steps.map((s) => s.do), ["walkTo", "walkTo", "walkTo"]);
  assert.notDeepEqual(rec.walkthrough.steps[0], { do: "walkTo", x: 1700, y: 760 }, "erster Weg endet an der Unterbrechung");
});

test("FA-DEV-11: gescheiterter Befehl verwirft die Aktion, die Figur läuft weiter: Schritt wird walkTo zum Haltepunkt", () => {
  const session = live();
  const { rt, frames, wait } = session;
  ok(rt.dispatch({ type: "exit", target: "hotspot-tuer-galerie" }));
  frames(3);
  assert.equal(rt.dispatch({ type: "inspect", item: "gibt-es-nicht" }).error.code, "item.unknown");
  assert.equal(walking(rt), true, "die Figur läuft weiter");
  wait();
  const { rec, diff } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.equal(rec.state.room, "foyer", "der Ausgang wurde nicht benutzt");
  assert.deepEqual(rec.walkthrough.steps, [{ do: "walkTo", x: rec.state.player.x, y: rec.state.player.y }]);
});

test("FA-DEV-11: Aktion, deren Effekte die Spielfigur laufen lassen, bleibt als Schritt erhalten", () => {
  const files = demoFiles();
  const room = files["content/rooms/foyer/room.json"];
  room.hotspots["hotspot-brunnen"].verbs.look = [{ type: "walkTo", x: 400, y: 1000 }, { type: "setFlag", flag: "test.gelaufen" }];
  const session = live(files);
  const { rt, wait } = session;
  ok(rt.dispatch({ type: "walkTo", point: [960, 975] })); // walkTo-Punkt des Brunnens: Die Aktion läuft sofort
  wait();
  ok(rt.dispatch({ type: "interact", target: "hotspot-brunnen", verb: "look" }));
  wait();
  const { rec, diff } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.deepEqual(rec.walkthrough.steps.map((s) => s.do), ["walkTo", "interact"]);
  assert.ok(rec.state.flags.includes("test.gelaufen"));
});

test("FA-DEV-11: walkTo außerhalb der Fläche und in ein Loch bleibt der Klickpunkt, 0 abweichende Felder", () => {
  const session = live();
  const { rt, wait } = session;
  ok(rt.dispatch({ type: "walkTo", point: [1900, 800] })); // jenseits der schrägen rechten Kante
  wait();
  ok(rt.dispatch({ type: "walkTo", point: [950, 880] })); // mitten im Loch vor dem Brunnen
  wait();
  const { rec, diff } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.deepEqual(rec.walkthrough.steps, [{ do: "walkTo", x: 1900, y: 800 }, { do: "walkTo", x: 950, y: 880 }]);
});

test("FA-DEV-11: Unterbrechung auf der Kante eines Lochs, 0 abweichende Felder", () => {
  const session = live();
  const { rt, frames, wait } = session;
  ok(rt.dispatch({ type: "walkTo", point: [760, 900] }));
  wait();
  ok(rt.dispatch({ type: "walkTo", point: [1160, 900] })); // kürzester Weg an der Unterkante des Lochs (y 930) entlang
  for (let i = 0; i < 500 && !(rt.state.player.y === 930 && rt.state.player.x > 850); i++) frames(1);
  assert.equal(rt.state.player.y, 930, "Figur läuft auf der Kante");
  ok(rt.dispatch({ type: "walkTo", point: [900, 1000] }));
  wait();
  const { rec, diff } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.equal(rec.walkthrough.steps[1].y, 930);
});

/** Demo mit Ölkanne und Zahnrad im Inventar nach „Ansehen“ am Brunnen, `combine` der beiden mit `effects`. */
function itemSession(effects) {
  const files = demoFiles();
  files["content/rooms/foyer/room.json"].hotspots["hotspot-brunnen"].verbs.look = [{ type: "addItem", item: "oelkanne" }, { type: "addItem", item: "zahnrad" }];
  files["content/items/oelkanne/item.json"].combine.zahnrad = effects;
  files["content/dialogs/kurz.json"] = { schemaVersion: 1, id: "kurz", start: "a", nodes: { a: { lines: [{ speaker: "lio", text: "Hm." }], options: [{ id: "x", text: "X", end: true }] } } };
  const session = live(files);
  ok(session.rt.dispatch({ type: "interact", target: "hotspot-brunnen", verb: "look" }));
  session.wait();
  return session;
}

const UNTERWEGS = "Befehl „combine“ während des Laufens";

for (const [what, effects] of [
  ["face (Blickrichtung wäre beim Abspielen eine andere)", [{ type: "face", facing: "left" }]],
  ["say, dann walkTo der Spielfigur (Effekt ersetzt den Weg erst später)", [{ type: "say", text: "Moment." }, { type: "walkTo", x: 1100, y: 990 }]],
]) {
  test(`FA-DEV-11: combine während des Laufens mit ${what} landet in untracked, Speichern abgelehnt`, () => {
    const session = itemSession(effects);
    const { rt, recorder, frames, wait } = session;
    ok(rt.dispatch({ type: "walkTo", point: [1700, 760] }));
    frames(5);
    assert.equal(walking(rt), true);
    ok(rt.dispatch({ type: "combine", a: "oelkanne", b: "zahnrad" }));
    wait();
    const rec = recorder.recording();
    assert.equal(rec.atRest, true);
    assert.deepEqual(rec.untracked, [UNTERWEGS]);
  });
}

test("FA-DEV-11: offener Dialog, während die Figur noch läuft, ist zum Speichern keine Ruhe", () => {
  const { rt, recorder, frames } = itemSession([{ type: "startDialog", dialog: "kurz" }]);
  ok(rt.dispatch({ type: "walkTo", point: [300, 1000] }));
  frames(3);
  ok(rt.dispatch({ type: "combine", a: "oelkanne", b: "zahnrad" }));
  for (let i = 0; i < 1000 && !(rt.state.dialog?.options.length > 0); i++) frames(1);
  assert.equal(walking(rt), true, "die Figur läuft noch, während der Dialog Optionen anbietet");
  assert.equal(atRest(rt), true, "für den Abspieler ist das Ruhe");
  const rec = recorder.recording();
  assert.equal(rec.atRest, false);
  assert.deepEqual(rec.untracked, [UNTERWEGS]);
});

test("FA-DEV-11: inspect während des Laufens sagt nur einen Text: 0 abweichende Felder", () => {
  const session = itemSession([{ type: "face", facing: "left" }]);
  const { rt, frames, wait } = session;
  ok(rt.dispatch({ type: "walkTo", point: [1700, 760] }));
  frames(5);
  ok(rt.dispatch({ type: "inspect", item: "oelkanne" }));
  wait();
  const { diff, rec } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.deepEqual(rec.walkthrough.steps.map((s) => s.do), ["interact", "walkTo", "inspect"]);
});

test("FA-DEV-11: inspect und skip während des Laufens: Speichern erlaubt, 0 abweichende Felder", () => {
  const session = itemSession([{ type: "face", facing: "left" }]);
  const { rt, frames, wait } = session;
  ok(rt.dispatch({ type: "walkTo", point: [1700, 760] }));
  frames(3);
  ok(rt.dispatch({ type: "inspect", item: "oelkanne" }));
  frames(3);
  assert.equal(rt.busy, true, "Sprechtext läuft");
  ok(rt.dispatch({ type: "skip" }));
  assert.equal(walking(rt), true, "die Figur läuft weiter");
  wait();
  const { diff, rec } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.deepEqual(rec.walkthrough.steps.map((s) => s.do), ["interact", "walkTo", "inspect", "skip"]);
});

/** Brunnen lehrt mit „Ansehen“ das Rezept für Leim. Danach läuft die Figur auf ihn zu und stellt unterwegs `crafts` × Leim her. */
function craftOnTheWay(change, crafts, after = () => {}) {
  const files = demoFiles();
  const brunnen = files["content/rooms/foyer/room.json"].hotspots["hotspot-brunnen"];
  brunnen.verbs.look = [{ type: "setFlag", flag: "gelernt" }];
  brunnen.verbs.use = [{ type: "if", cond: { hasItem: "leim" }, then: [{ type: "setFlag", flag: "geklebt" }] }];
  change(brunnen);
  files["content/items/leim/item.json"] = { schemaVersion: 1, id: "leim", name: "Leim", description: "Klebt.", type: "alchemie" };
  files["content/recipes/leim.json"] = {
    schemaVersion: 1, id: "leim", name: "Leim", result: "leim", unlockedBy: "gelernt", ingredients: ["Harz"], summary: "Verbindet.", page: 1,
  };
  const session = live(files);
  const { rt, frames, wait } = session;
  const click = (verb) => ok(rt.dispatch({ type: "interact", target: "hotspot-brunnen", verb }));
  click("look");
  wait();
  ok(rt.dispatch({ type: "walkTo", point: [1700, 760] }));
  wait();
  click("use");
  for (let i = 0; i < crafts; i++) {
    frames(3);
    assert.equal(walking(rt), true);
    ok(rt.dispatch({ type: "craft", recipe: "leim" }));
  }
  after(session);
  wait();
  return session;
}

test("FA-G-01: craft auf dem Weg steht vor dem laufenden Schritt, dessen Aktion den Gegenstand schon abfragt: 0 abweichende Felder", () => {
  const session = craftOnTheWay(() => {}, 2);
  const { diff, rec } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.deepEqual(rec.walkthrough.steps.map((s) => s.do), ["interact", "walkTo", "craft", "craft", "interact"]);
  assert.ok(session.rt.state.flags.has("geklebt"), "die Aktion lief, craft hat sie nicht verworfen");
});

test("FA-G-01: blendet craft auf dem Weg das laufende Ziel aus, steht das in untracked, denn der Lösungsweg ist nicht spielbar", () => {
  const hide = (brunnen) => { brunnen.visibleIf = { not: { hasItem: "leim" } }; };
  const { recorder, files, rt } = craftOnTheWay(hide, 1);
  assert.ok(rt.state.flags.has("geklebt"), "im Spiel lief die Aktion");
  const { walkthrough, untracked } = recorder.recording();
  assert.deepEqual(untracked, ["Ziel „hotspot-brunnen“ verschwand während des Laufens"]);
  assert.match(playWalkthrough(files, walkthrough).failure.message, /hotspot-brunnen/);
  // Klickt der Spieler um, bleibt vom Schritt nur ein `walkTo`: spielbar, also kein Eintrag.
  const redirected = craftOnTheWay(hide, 1, ({ rt }) => ok(rt.dispatch({ type: "walkTo", point: [600, 900] })));
  assert.deepEqual(replay(redirected, { complete: false }).diff, []);
});

test("FA-E-20: skip mit line zeichnet der Rekorder nicht auf, der Lösungsweg führt trotzdem zum selben Zustand", () => {
  const session = itemSession([{ type: "face", facing: "left" }]);
  const { rt, wait } = session;
  ok(rt.dispatch({ type: "inspect", item: "oelkanne" }));
  ok(rt.dispatch({ type: "skip", line: true }));
  assert.equal(rt.busy, false, "der Satz ist weg");
  wait();
  const { diff, rec } = replay(session, { complete: false });
  assert.deepEqual(diff, []);
  assert.deepEqual(rec.walkthrough.steps.map((s) => s.do), ["interact", "inspect"]);
});

test("FA-DEV-11: Hot Reload mit geändertem Inhalt landet in untracked, gleicher Inhalt nicht", () => {
  const { rt, recorder, files } = live();
  rt.replaceContent(loadContent(structuredClone(files)).content); // z. B. nach dem Speichern von walkthrough.json
  assert.deepEqual(recorder.recording().untracked, []);
  const changed = structuredClone(files);
  changed["content/rooms/foyer/room.json"].hotspots["hotspot-brunnen"].verbs.look = [{ type: "setFlag", flag: "neu" }];
  rt.replaceContent(loadContent(changed).content);
  assert.deepEqual(recorder.recording().untracked, ["Inhalt neu geladen"]);
});

test("FA-DEV-11: toStep ist die Umkehrung von toCommand für jedes do mit Befehl", () => {
  const steps = [
    { do: "interact", target: "hotspot-tor", verb: "open" },
    { do: "exit", target: "hotspot-tuer" },
    { do: "useItem", item: "oelkanne", target: "hubert" },
    { do: "combine", a: "oelkanne", b: "zahnrad" },
    { do: "choose", option: "tschuess" },
    { do: "walkTo", x: 12.5, y: 900 },
    { do: "inspect", item: "siegel" },
    { do: "skip" },
  ];
  for (const step of steps) assert.deepEqual(toStep(command.parse(toCommand(step).command)), step);
});

test("FA-DEV-11: abgelehnte Befehle und skip ohne Skript zeichnet der Rekorder nicht auf", () => {
  const { rt, recorder, wait } = live();
  assert.equal(rt.dispatch({ type: "walkTo" }).ok, false); // command.invalid
  assert.equal(rt.dispatch({ type: "exit", target: "hotspot-tor" }).ok, false); // command.exit-missing
  ok(rt.dispatch({ type: "skip" }));
  wait();
  assert.deepEqual(recorder.recording().walkthrough, { schemaVersion: 1, steps: [] });
});

test("FA-DEV-11: Befehle ohne Schritt: save fehlt im Lösungsweg, andere (z. B. load) und setFlag landen in untracked", () => {
  const files = demoFiles();
  const { content } = loadContent(files);
  const rt = createRuntime(content, { room: "foyer", spawn: "start" });
  // Kern mit Befehlen, die es in diesem Schema noch nicht gibt (FA-E-21).
  const real = rt.dispatch;
  rt.dispatch = (c) => (c?.type === "save" || c?.type === "load" ? { ok: true } : real(c));
  const recorder = recordWalkthrough(rt);
  ok(rt.dispatch({ type: "save" }));
  assert.deepEqual(recorder.recording().untracked, []);
  ok(rt.dispatch({ type: "load" }));
  rt.setFlag("foyer.tor-offen");
  const rec = recorder.recording();
  assert.deepEqual(rec.walkthrough.steps, []);
  assert.deepEqual(rec.untracked, ["Befehl „load“", "setFlag"]);
});

test("FA-DEV-11: ein Rekorder je Laufzeit, auch bei erneutem Anhängen (Fast Refresh)", () => {
  const { rt, recorder, wait } = live();
  assert.equal(recordWalkthrough(rt), recorder);
  ok(rt.dispatch({ type: "walkTo", point: [700, 1000] }));
  wait();
  assert.equal(recorder.recording().walkthrough.steps.length, 1);
});

test("FA-DEV-11: Checkpoint am letzten Schritt, Fehler bei fehlendem Schritt, ungültiger und doppelter ID", () => {
  const { rt, recorder, wait } = live();
  assert.equal(recorder.checkpoint("start").error.code, "walkthrough.checkpoint-invalid");
  ok(rt.dispatch({ type: "walkTo", point: [700, 1000] }));
  wait();
  assert.equal(recorder.checkpoint("Mit Leerzeichen").error.code, "walkthrough.checkpoint-invalid");
  ok(recorder.checkpoint("am-brunnen"));
  ok(rt.dispatch({ type: "walkTo", point: [900, 1040] }));
  wait();
  assert.equal(recorder.checkpoint("am-brunnen").error.code, "walkthrough.checkpoint-duplicate");
  assert.deepEqual(recorder.recording().walkthrough.steps.map((s) => s.checkpoint), ["am-brunnen", undefined]);
});

test("FA-DEV-11: Aufnahme mitten im Laufen ist nicht in Ruhe, der Zustand stimmt mit dem Kern überein", () => {
  const { rt, recorder, frames } = live();
  ok(rt.dispatch({ type: "walkTo", point: [1700, 760] }));
  frames(3);
  const rec = recorder.recording();
  assert.equal(rec.atRest, false);
  assert.deepEqual(rec.state, snapshotState(rt.state));
});

test("FA-E-89: unterwegs etwas aus der Ferne ansehen: walkTo auf die Haltestelle, dann interact, 0 abweichende Felder", () => {
  const files = demoFiles(), brunnen = files["content/rooms/foyer/room.json"].hotspots["hotspot-brunnen"];
  Object.assign(brunnen, { lookFromAfar: true, verbs: { ...brunnen.verbs, look: [{ type: "setFlag", flag: "brunnen.gesehen" }] } });
  const session = live(files), { rt, frames, wait } = session;
  ok(rt.dispatch({ type: "walkTo", point: [1700, 760] }));
  frames(20);
  assert.equal(walking(rt), true);
  ok(rt.dispatch({ type: "interact", target: "hotspot-brunnen", verb: "look" }));
  assert.equal(walking(rt), false);
  wait();
  const { rec, diff } = replay(session, { complete: false }); // prüft auch, dass `untracked` leer ist
  assert.deepEqual(diff, []);
  assert.deepEqual(rec.walkthrough.steps.map((s) => s.do), ["walkTo", "interact"]);
});
