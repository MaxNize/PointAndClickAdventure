// Lösungsweg am Kessel (FA-E-66, FA-E-85): Ein Schritt braut, auch mit Überkochen, Zurücktreten und ohne Zeitdruck. Der Rekorder schreibt dieselben Schritte.
import test from "node:test";
import assert from "node:assert/strict";
import { playWalkthrough } from "../../../../tools/content/demoPlay.mjs";
import { brew, ITEMS, pot, SWAY } from "../timing/testBrewing.mjs";
import { FILES, OPEN, say, set, wait } from "../timing/testTiming.mjs";
import { recordWalkthrough } from "./recorder.ts";
import { DEFAULTS, playStep, settle } from "./settle.ts";

const CHEST = { do: "interact", target: "hotspot-kiste", verb: "open" }, CALM = { do: "calmTiming" }, BACK = { do: "leaveTiming" };
const play = (extra = {}) => ({ do: "timing", ...extra });
const LISTS = [1, 2, 3, 4].map((n) => ({ solved: [set(`gut${n}`)], boiled: [set(`ueber${n}`)] }));
const DONE = ["round.1", "round.2", "round.3", "round.4", "solved"];
const own = (flags) => [...flags].filter((f) => f.startsWith("timing.")).map((f) => f.slice(13)).sort();
const openKettle = (files, items = []) => { files["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs.open = [...items.map((item) => ({ type: "addItem", item })), OPEN]; };

/** Die Kiste gibt beim ersten Mal die Zutaten her und öffnet jedes Mal das Spiel. Ist es geschafft, endet das Spiel. */
function walk(def, steps, { items = ITEMS, edit = () => {}, ...options } = {}) {
  const files = { ...structuredClone(FILES), "content/timings/spiel.json": def };
  openKettle(files);
  const { open } = files["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs;
  open.push({ type: "if", cond: { flag: "timing.spiel.solved" }, then: [{ type: "endGame" }] });
  open.unshift({ type: "if", cond: { not: { flag: "beutel" } }, then: [set("beutel"), ...items.map((item) => ({ type: "addItem", item }))] });
  edit(files, open);
  return playWalkthrough(files, { schemaVersion: 1, steps: [CHEST, ...steps] }, options);
}
/** Der Weg führt zu `flags`. Ohne „solved“ fehlt nur das Spielende. */
function ends(def, steps, flags, options) {
  const r = walk(def, steps, options);
  assert.deepEqual([r.failure?.code, r.errors, own(r.state.flags)], [flags.includes("solved") ? undefined : "walkthrough.unsolvable", [], flags], JSON.stringify([steps, r.failure]));
  return r.state.flags;
}

test("FA-E-66: Der Lösungsweg braut fehlerfrei bis zum Ende, gleich bei 8, 50 und 200 ms je Bild, auch bei schwankendem Feuer", () => {
  for (const extra of [{}, { sway: SWAY, harder: { by: 0.01, when: [{ hasItem: "leim" }] } }]) for (const tickMs of [8, 50, 200]) {
    const flags = ends(brew(extra, LISTS), [play()], DONE, { tickMs });
    assert.ok(["gut1", "gut2", "gut3", "gut4", "fertig"].every((f) => flags.includes(f)) && !flags.includes("ueber"));
  }
});

test("FA-E-66: Reicht nur die höchste Stufe an den Bereich, dreht der Abspieler sie auf und rechtzeitig zurück", () => {
  ends(brew({}, [{}, {}, {}, { from: 0.72, to: 0.95 }]), [play()], DONE);
});

test("FA-E-66: Liegt die zweithöchste Stufe genau auf der unteren Grenze, nimmt der Abspieler die höchste", () => {
  ends(brew({}, [{}, { load: 0 }, { load: 0 }, { from: 0.6, to: 0.92 }]), [play()], DONE);
});

test("FA-E-66: „boil“ lässt jede Runde überkochen, danach beginnt die Runde oder alles neu", () => {
  for (const restart of ["round", "all"]) for (const round of [0, 1, 2, 3]) {
    const flags = ends(brew({ restart }, LISTS), [play({ boil: [...Array(round).fill(0), 1] })], ["boiled.1", ...DONE]);
    assert.deepEqual(flags.filter((f) => /^ueber\d/.test(f)), [`ueber${round + 1}`]);
  }
});

test("FA-E-66: Nach „rounds“ tritt leaveTiming zurück, der nächste Schritt „timing“ braut dort weiter", () => {
  ends(brew(), [play({ rounds: 2 }), BACK], ["round.1", "round.2"]);
  ends(brew(), [play({ rounds: 2 }), BACK, CHEST, play()], DONE);
});

test("FA-E-66: Schließt „leave“ den Kessel, ist der Schritt fertig. Ein Schritt, der mehr Runden verlangt, scheitert", () => {
  const def = brew({}, [{}, { leave: { flag: "beutel" } }]);
  for (const step of [play(), play({ rounds: 2 })]) ends(def, [step, CHEST, play()], DONE);
  assert.match(walk(def, [play({ rounds: 3 })]).failure.message, /Es ging zu, bevor es geschafft war/);
  assert.match(walk(def, [play({ boil: [0, 0, 1] })]).failure.message, /Es ist zu, „boil“ verlangt aber noch Überkochen/);
});

test("FA-E-66: Schließt eine Sanduhr den Kessel, bevor eine Runde mit „leave“ geschafft ist, scheitert der Schritt", () => {
  const edit = (files, open) => {
    files["content/clocks/glas.json"] = { schemaVersion: 1, id: "glas", seconds: 30, elapsed: [set("abgelaufen")] };
    open.splice(1, 0, { type: "startClock", clock: "glas" });
  };
  for (const step of [play(), play({ rounds: 2 })]) assert.match(walk(brew({}, [{}, { before: [wait(30_000)], leave: { flag: "beutel" } }]), [step], { edit }).failure.message, /Es ging zu, bevor es geschafft war/);
});

test("FA-E-85: Nach calmTiming bleibt der Kessel offen, „timing“ braut in jeder Runde bis zu denselben Flags weiter", () => {
  for (const rounds of [0, 1, 2, 3]) ends(brew({ sway: SWAY }), [play({ rounds }), CALM, play()], DONE);
  ends(brew(), [CALM, play({ rounds: 1 }), BACK, CHEST, play()], DONE);
});

test("FA-E-85: Ohne Zeitdruck lassen nur Fehler überkochen, beim Feuer gibt es keine", () => {
  for (const round of [1, 2, 3]) ends(brew(), [CALM, play({ boil: [...Array(round).fill(0), 1] })], ["boiled.1", ...DONE]);
  assert.match(walk(brew(), [CALM, play({ boil: [1] })]).failure.message, /Runde 1: Ohne Zeitdruck kocht hier nichts über/);
});

test("FA-E-66: Fehlt eine Zutat im Beutel, nennt der Schritt den Grund", () => {
  assert.match(walk(brew(), [play()], { items: ["leim"] }).failure.message, /Runde 3: item\.not-in-inventory/);
});

/** Spielt die Runde bis in ihre Liste `solved` */
function finishRound(g) {
  settle(g.rt, DEFAULTS);
  const item = g.rt.content.timings.get("spiel").def.rounds[g.open().round].item;
  if (item) { g.ready(); g.drop(item); }
  g.cook(() => g.open().phase === "solved");
}
/** Nimmt auf, was `act` tut, und spielt es ab. Rückgabe: Schritte ab dem Öffnen, was fehlt, und beide Endzustände */
function record(def, act) {
  const make = () => pot(def, { open: false, edit: openKettle }), g = make(), recorder = recordWalkthrough(g.rt), again = make();
  const enter = () => { playStep(g.rt, CHEST, DEFAULTS); settle(g.rt, DEFAULTS); };
  enter();
  act({ ...g, enter, round() { settle(g.rt, DEFAULTS); g.win(); }, spill: g.burn, half: () => finishRound(g), wrong() { g.ready(); g.drop("kugel"); } });
  settle(g.rt, DEFAULTS);
  const { walkthrough: { steps }, untracked, state } = recorder.recording();
  for (const step of steps) { const r = playStep(again.rt, step, DEFAULTS); assert.ok(r.ok, `${JSON.stringify(step)} ${r.message}`); assert.ok(settle(again.rt, DEFAULTS)); }
  assert.deepEqual(steps[0], CHEST);
  return { steps: steps.slice(1), untracked, same: [[...again.rt.state.flags].sort(), [...state.flags].sort()] };
}
function check(def, act, steps, lost = []) {
  const r = record(def, act);
  assert.deepEqual([r.steps, r.untracked], [steps, lost]);
  if (lost.length === 0) assert.deepEqual(...r.same);
}
const rest = (g) => { while (g.open()) g.round(); };

test("FA-E-66: Der Rekorder macht aus Flammen, Zutaten, Fehlern und Überkochen einen Schritt", () => {
  check(brew({}, LISTS), rest, [play()]);
  check(brew({}, LISTS), (g) => { g.round(); g.wrong(); g.spill(); rest(g); }, [play({ boil: [0, 1] })]);
});

test("FA-E-66: Zurücktreten und „leave“ schreiben die geschafften Runden, ein Druck während einer Liste nichts", () => {
  const spoken = brew({}, [{ solved: [say("Gut.")] }]);
  check(spoken, (g) => { g.half(); g.send("leaveTiming"); g.round(); settle(g.rt, DEFAULTS); g.send("leaveTiming"); }, [play({ rounds: 2 }), BACK]);
  check(brew(), (g) => { settle(g.rt, DEFAULTS); g.send("leaveTiming"); g.enter(); rest(g); }, [BACK, CHEST, play()]);
  check(brew({}, [{}, { leave: { hasItem: "leim" } }]), (g) => { g.round(); g.round(); settle(g.rt, DEFAULTS); assert.equal(g.open(), undefined); g.enter(); rest(g); }, [play({ rounds: 2 }), CHEST, play()]);
});

test("FA-E-66: Fehler beim Zurücktreten stehen in untracked, bis das Spiel sie löscht", () => {
  const lost = "Fehler im Zeitspiel „spiel“ beim Zurücktreten", slip = (g) => { g.round(); g.wrong(); g.send("leaveTiming"); };
  check(brew(), slip, [play({ rounds: 1 }), BACK], [lost]);
  check(brew(), (g) => { slip(g); g.enter(); rest(g); }, [play({ rounds: 1 }), BACK, CHEST, play()]);
  check(brew(), (g) => { slip(g); g.enter(); g.spill(); settle(g.rt, DEFAULTS); g.send("leaveTiming"); }, [play({ rounds: 1 }), BACK, CHEST, play({ boil: [0, 1], rounds: 0 }), BACK]);
});

test("FA-E-66: Setzt „early“ etwas, steht die zu frühe Zutat einmal in untracked, reine Sätze und wirkungslose Versuche nicht", () => {
  const def = (...early) => brew({ tray: [{ item: "kugel", early }, { item: "leim" }, { item: "salbe" }] }), changes = def(say("Zuletzt."), set("zu-frueh"));
  const lost = "Zutat „kugel“ im Zeitspiel „spiel“ zu früh hineingegeben", twice = (g) => { g.round(); g.wrong(); g.wrong(); rest(g); };
  check(changes, twice, [play()], [lost]);
  check(def(say("Zuletzt.")), twice, [play()]);
  // Beim Feuer wirkt keine Zutat, in ihrer eigenen Runde ist sie richtig, und ohne sie im Beutel geschieht nichts.
  check(changes, (g) => { settle(g.rt, DEFAULTS); g.send("drop", { item: "kugel" }); rest(g); }, [play()]);
  const g = pot(changes, { items: ["leim", "salbe"] }), recorder = recordWalkthrough(g.rt), before = recorder.recording().untracked;
  g.win();
  g.ready();
  assert.equal(g.drop("kugel"), "item.not-in-inventory");
  assert.deepEqual(recorder.recording().untracked, before);
});

test("FA-E-85: Der Rekorder schreibt calmTiming zwischen zwei Teile desselben Spiels, in jeder Phase und nur einmal", () => {
  const calm = (g) => { g.send("calmTiming"); g.send("calmTiming"); };
  const spoken = brew({}, LISTS.map((l, i) => ({ before: [set(`vor${i}`), say("Hm.")], solved: [...l.solved, say("Gut.")], boiled: [say("Oh.")] })));
  check(spoken, (g) => { calm(g); rest(g); }, [CALM, play()]); // in „before“
  check(spoken, (g) => { g.round(); settle(g.rt, DEFAULTS); calm(g); rest(g); }, [play({ rounds: 1 }), CALM, play()]);
  check(spoken, (g) => { g.half(); calm(g); rest(g); }, [CALM, play()]);
  check(spoken, (g) => { for (const _ of ITEMS) g.round(); g.half(); calm(g); }, [play({ rounds: 3 }), CALM, play()]);
  check(spoken, (g) => { g.round(); g.spill(); assert.equal(g.open().phase, "boiled"); calm(g); rest(g); }, [play({ boil: [0, 1], rounds: 0 }), CALM, play()]);
  check(spoken, (g) => { g.round(); g.ready(); g.drop("leim"); assert.equal(g.open().phase, "play"); calm(g); rest(g); }, [play({ rounds: 1 }), CALM, play()]); // während sie zieht
  check(spoken, (g) => { g.round(); settle(g.rt, DEFAULTS); calm(g); g.send("leaveTiming"); }, [play({ rounds: 1 }), CALM, BACK]);
});
