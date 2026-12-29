// Schema der Zeitspiele (FA-E-63, FA-E-64). Welche Dateien es gibt und worauf sie verweisen, prüft erst der Validator.
import assert from "node:assert/strict";
import test from "node:test";
import { createBeatJudge, planBeats } from "../timing/beat.ts";
import { timing } from "./timing.ts";

const beat = () => ({
  schemaVersion: 1, id: "klopfen", kind: "beat", foam: 3, windowMs: 300,
  easy: { after: 2, pace: 0.7, windowMs: 400 }, calm: "klopfen-ruhig",
  rounds: [{
    slotMs: 1000, slots: "-xx-", listen: 1, times: 2, calm: "start",
    before: [{ type: "say", text: "Hör zu." }], solved: [], boiled: [{ type: "say", text: "Noch einmal." }],
  }],
  boiled: [{ type: "wait", ms: 2300 }], solved: [{ type: "setFlag", flag: "klopfen.fertig" }],
});
const call = () => ({
  schemaVersion: 1, id: "zusehen", kind: "call", foam: 3, deadlineMs: 4000, stayMs: 1000, againMs: 3000,
  easy: { after: 2, deadlineMs: 7000 }, calm: "zusehen-ruhig",
  calls: [{ id: "halt", text: "Halt!" }, { id: "leiser", text: "Leiser!" }],
  rounds: [{ act: "zu-laut", call: "leiser", leadMs: 3000, showMs: 150, calm: "start", solved: [{ type: "say", text: "Na gut." }] }],
  boiled: [], solved: [],
});

/** Felder, die nach `change` beanstandet werden, leer heißt gültig */
function issues(make, change = () => {}) {
  const data = make();
  change(data, data.rounds[0]);
  const result = timing.safeParse(data);
  return result.success ? [] : result.error.issues.map((i) => i.path.join("."));
}
/** Setzt ein Feld der Runde oder, mit `top`, des Spiels */
const inRound = (key, value) => (_, round) => { round[key] = value; };
const top = (key, value) => (data) => { data[key] = value; };

test("FA-E-63, FA-E-64: Beide Beispiele sind gültig, auch mit restart und seen", () => {
  assert.deepEqual([issues(beat), issues(call)], [[], []]);
  for (const restart of ["round", "all"]) assert.deepEqual(issues(beat, top("restart", restart)), []);
  assert.deepEqual(issues(call, inRound("seen", "x".repeat(80))), []);
});

test("FA-E-63: Zuhören ist Pflicht, sonst träfe ein später Klick den ersten Platz der neuen Runde", () => {
  assert.deepEqual(issues(beat, inRound("listen", 0)), ["rounds.0.listen"]);
});

test("FA-E-64: Vorlauf und Übergang ergeben mindestens 300 ms, auch nach einer Unterbrechung", () => {
  const lead = (leadMs, showMs) => issues(call, (_, round) => Object.assign(round, { leadMs, showMs }));
  assert.deepEqual([lead(150, 150), lead(0, 300), lead(300, 0)], [[], [], []]);
  assert.deepEqual([lead(149, 150), lead(0, 0)], [["rounds.0.leadMs"], ["rounds.0.leadMs"]]);
  assert.deepEqual([issues(call, top("againMs", 300)), issues(call, top("againMs", 299))], [[], ["againMs"]]);
});

test("FA-E-63: Ein Muster beginnt mit einer Pause und hat 2 bis 16 Plätze mit mindestens einem Schlag", () => {
  for (const slots of ["-x", "-x-xx", `-${"x".repeat(15)}`]) assert.deepEqual(issues(beat, inRound("slots", slots)), [], slots);
  for (const slots of ["", "-", "x", "x-x-", "----", `-${"x".repeat(16)}`, "-X-", "x x"]) assert.deepEqual(issues(beat, inRound("slots", slots)), ["rounds.0.slots"], slots);
});

test("FA-E-63, FA-E-64: Unspielbares ist ungültig: zu kurz, zu enges oder zu weites Fenster, leichter schwerer als normal", () => {
  const beats = (slotMs, windowMs, easy) => issues(beat, (d, round) => { round.slotMs = slotMs; d.windowMs = windowMs; Object.assign(d.easy, easy); });
  assert.deepEqual([beats(200, 50, { windowMs: 50 }), beats(199, 50, { windowMs: 50 })], [[], ["rounds.0.slotMs"]]);
  assert.deepEqual([beats(1000, 49, {}), beats(1000, 50, { windowMs: 49 })], [["windowMs"], ["easy.windowMs", "easy.windowMs"]]);
  assert.deepEqual([beats(1000, 300, { windowMs: 300 }), beats(1000, 300, { windowMs: 299 })], [[], ["easy.windowMs"]]);
  assert.deepEqual([beats(600, 300, { windowMs: 400 }), beats(598, 300, { windowMs: 400 })], [[], ["windowMs"]]);
  assert.deepEqual([beats(700, 300, { windowMs: 500 }), beats(700, 300, { windowMs: 501 })], [[], ["easy.windowMs"]]);
  const calls = (deadlineMs, easyMs) => issues(call, (d) => { d.deadlineMs = deadlineMs; d.easy.deadlineMs = easyMs; });
  assert.deepEqual([calls(500, 500), calls(499, 500), calls(4000, 3999)], [[], ["deadlineMs"], ["easy.deadlineMs"]]);
});

test("FA-E-63: Wer jeden Schlag genau trifft, hat auch an den Grenzen des Schemas 0 Fehler", () => {
  for (const pace of [0.1, 0.7, 1]) {
    const round = { slotMs: 200, slots: `-${"x".repeat(15)}`, listen: 1, times: 9 }, judge = createBeatJudge(round, { windowMs: 50, pace }), { beats, endMs } = planBeats(round, pace);
    const faults = beats.filter((b) => b.counts).map(({ at }) => judge.pass(at) + (judge.press(at) === "hit" ? 0 : 1)).concat(judge.pass(endMs + 500));
    assert.deepEqual([faults.reduce((a, b) => a + b), judge.done], [0, true], `Tempo ${pace}`);
  }
});

test("FA-E-64: act trägt keinen Namen, den schon eine Phase oder Wertung hat", () => {
  for (const act of ["before", "play", "hit", "miss", "boiled", "solved"]) assert.deepEqual(issues(call, inRound("act", act)), ["rounds.0.act"], act);
  assert.deepEqual(issues(call, inRound("act", "solved-zu-frueh")), []);
});

test("FA-E-63, FA-E-64: Zahlen außerhalb ihrer Grenzen fallen auf", () => {
  const cases = [
    [beat, top("foam", 0), "foam"], [beat, top("foam", 10), "foam"], [beat, top("windowMs", 0), "windowMs"],
    [beat, (d) => { d.easy.after = 0; }, "easy.after"], [beat, (d) => { d.easy.pace = 0; }, "easy.pace"], [beat, (d) => { d.easy.pace = 1.1; }, "easy.pace"],
    [beat, inRound("times", 0), "rounds.0.times"], [beat, inRound("slotMs", 0.5), "rounds.0.slotMs"], [beat, top("restart", "never"), "restart"],
    [call, top("deadlineMs", 0), "deadlineMs"], [call, top("stayMs", -1), "stayMs"], [call, top("deadlineMs", 60_001), "deadlineMs"],
    [call, inRound("seen", "x".repeat(81)), "rounds.0.seen"], [call, top("calls", []), "calls"],
  ];
  for (const [make, change, path] of cases) assert.ok(issues(make, change).includes(path), path);
  for (const make of [beat, call]) {
    assert.deepEqual(issues(make, (d) => { d.rounds = []; }), ["rounds"]);
    assert.deepEqual(issues(make, (d, round) => { d.rounds = Array(10).fill(round); }), ["rounds"]);
  }
});

test("FA-E-63, FA-E-64: Pflichtfelder fehlen nie unbemerkt, und Felder der anderen Art sind Tippfehler", () => {
  for (const make of [beat, call]) {
    for (const key of ["calm", "easy", "boiled", "solved", "foam", "rounds"]) assert.ok(issues(make, (d) => { if (key === "rounds") d.rounds = undefined; else delete d[key]; }).includes(key), key);
    assert.deepEqual(issues(make, (_, round) => { delete round.calm; }), ["rounds.0.calm"]);
    assert.deepEqual(issues(make, (_, round) => { delete round.before; delete round.solved; delete round.boiled; }), []);
    assert.deepEqual(issues(make, inRound("sloved", [])), ["rounds.0"]);
  }
  assert.deepEqual(issues(beat, top("deadlineMs", 4000)), [""]);
  assert.deepEqual(issues(call, inRound("listen", 1)), ["rounds.0"]);
  assert.deepEqual(issues(beat, top("kind", "heat")), ["kind"]);
});
