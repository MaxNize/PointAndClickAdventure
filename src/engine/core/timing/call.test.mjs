// Regeln für „Zuschauen und rufen“ (FA-E-64). Ohne Browser.
import assert from "node:assert/strict";
import test from "node:test";
import { addFault } from "./beat.ts";
import { createCallJudge, recueCall } from "./call.ts";
import { FRAMES, playFrames, randomFrom } from "./play.fixture.mjs";

const RULES = { deadlineMs: 4000, stayMs: 1000, againMs: 3000 };
/** Der Fehler ist bei 3150 zu sehen, die Frist endet bei 7150, gewertet wird nach 7250, noch einmal zu sehen ist er bei 11450. */
const ROUND = { call: "halt", leadMs: 3000, showMs: 150 }, SHOWN = 3150, DUE = 7150, AGAIN = 11_450;
const send = (calls) => calls.map(([name, at]) => ({ at, send: (judge) => judge.call(name, at) }));
/** Spielt Rufe `[Name, Zeit]` */
function play(calls, { round = ROUND, rules = RULES, endMs = 8000, ...how } = {}) {
  const judge = createCallJudge(round, rules);
  return { ...playFrames(judge, send(calls), { endMs, ...how }), shownAt: judge.shownAt };
}

test("FA-E-64: Zu sehen bei 3150, Frist bis 7150, gewertet nach 7250, noch einmal zu sehen bei 11450", () => {
  const judge = createCallJudge(ROUND, RULES);
  assert.equal(judge.shownAt, SHOWN);
  assert.deepEqual([judge.pass(DUE), judge.pass(7250), judge.shownAt], [0, 0, SHOWN]);
  assert.deepEqual([judge.pass(7251), judge.shownAt, judge.pass(7300)], [1, AGAIN, 0]);
  assert.deepEqual([judge.call("halt", AGAIN - 1), judge.call("halt", AGAIN)], ["ignored", "hit"]);
});

test("FA-E-64: Bei 3 s Frist zählt der Ruf nach 2,9 s, nach 3,1 s ist es genau ein Fehler", () => {
  const rules = { ...RULES, deadlineMs: 3000 };
  assert.deepEqual(play([["halt", SHOWN + 2900]], { rules }), { verdicts: ["hit"], faults: 0, done: true, shownAt: SHOWN });
  assert.equal(play([["halt", SHOWN + 3000]], { rules }).done, true, "der letzte Augenblick gehört dazu");
  for (const late of [3001, 3099, 3100, 3200]) {
    const { faults, done } = play([["halt", SHOWN + late]], { rules });
    assert.deepEqual([faults, done], [1, false], `${late} ms`);
  }
});

test("FA-E-64: Kein Ruf und ein falscher Ruf kosten je einen Fehler, nicht zwei", () => {
  assert.equal(play([]).faults, 1);
  assert.deepEqual(play([["leiser", 4000]]), { verdicts: ["miss"], faults: 1, done: false, shownAt: 4000 + 1000 + 150 + 3000 + 150 });
  assert.deepEqual(play([["leiser", 4000], ["lauter", 4100], ["halt", 4200]]).verdicts, ["miss", "ignored", "ignored"]);
  assert.equal(play([["leiser", DUE - 10]]).faults, 1, "falsch kurz vor dem Ende der Frist");
  assert.deepEqual([play([["leiser", DUE + 50]]).faults, play([["leiser", DUE + 50]]).shownAt], [1, AGAIN], "falsch kurz danach");
});

test("FA-E-64: Danach kommt derselbe Fehler noch einmal, mit voller Frist", () => {
  assert.deepEqual(play([["halt", AGAIN + 4000]], { endMs: 20_000 }), { verdicts: ["hit"], faults: 1, done: true, shownAt: AGAIN });
  assert.equal(play([], { endMs: AGAIN + 4101 }).faults, 2);
});

test("FA-E-64: Ein Ruf vor dem Fehler kostet nichts und zählt nicht", () => {
  assert.deepEqual(play([["halt", 100], ["leiser", 1900], ["leiser", SHOWN - 1], ["halt", SHOWN]]),
    { verdicts: ["ignored", "ignored", "ignored", "hit"], faults: 0, done: true, shownAt: SHOWN });
});

test("FA-E-64: Ein Doppelruf ist einer, und um den Rundenwechsel kostet er nichts", () => {
  assert.deepEqual(play([["halt", 4000], ["halt", 4080]]).faults, 0);
  assert.deepEqual(play([["leiser", 4000], ["leiser", 4080]]).verdicts, ["miss", "ignored"]);
  const done = createCallJudge(ROUND, RULES);
  assert.deepEqual([done.call("halt", 4000), done.call("halt", 4080), done.call("leiser", 5000), done.pass(60_000)], ["hit", "ignored", "ignored", 0]);
  // Kürzester erlaubter Vorlauf: Ein später Ruf der alten Runde liegt höchstens 300 ms hinter dem Beginn der neuen.
  const next = createCallJudge({ ...ROUND, leadMs: 150 }, RULES);
  assert.deepEqual([-250, 0, 299].map((at) => next.call("leiser", at)), ["ignored", "ignored", "ignored"]);
});

test("FA-E-64: Die Wertung hängt nicht von der Bildrate ab, auch nicht bei schwankender", () => {
  const cases = [[["halt", DUE - 1]], [["halt", DUE + 1]], [["leiser", SHOWN + 1], ["halt", 8000]], [["halt", SHOWN - 1], ["halt", AGAIN + 3999]]];
  for (const calls of cases) {
    const [fast, ...others] = Object.values(FRAMES).map((frame) => play(calls, { frame, endMs: 25_000 }));
    for (const other of others) assert.deepEqual(other, fast);
  }
});

test("FA-E-64: Ein Ruf, der bis 100 ms zu spät ankommt, zählt mit seiner eigenen Zeit", () => {
  for (const lateMs of [0, 50, 90]) assert.equal(play([["halt", DUE]], { lateMs }).faults, 0, `${lateMs} ms`);
});

test("FA-E-64: Falsch ist es vom Übergang an, nach einem Fehler noch kurz weiter, nach dem passenden Ruf nicht mehr", () => {
  const judge = createCallJudge(ROUND, RULES), at = (ms) => judge.wrong(ms);
  assert.deepEqual([0, 2999, 3000, SHOWN].map(at), [false, false, true, true]);
  assert.equal(judge.call("leiser", 4000), "miss");
  assert.deepEqual([4000, 4999, 5000, judge.shownAt - 151, judge.shownAt - 150].map(at), [true, true, false, false, true]);
  assert.equal(judge.call("halt", judge.shownAt), "hit");
  assert.equal(at(judge.shownAt), false);
});

test("FA-E-64: Ein langes Bild zählt jede verstrichene Frist, endlose Zeit keine und hängt nicht", () => {
  assert.equal(createCallJudge(ROUND, RULES).pass(AGAIN + 4101), 2);
  const judge = createCallJudge(ROUND, RULES);
  assert.deepEqual([judge.pass(Infinity), judge.shownAt, judge.call("halt", SHOWN)], [0, SHOWN, "hit"]);
});

test("FA-E-64: Nach einer Unterbrechung ist erst alles richtig, dann kommt derselbe Fehler mit voller Frist", () => {
  const again = recueCall({ ...ROUND, leadMs: 9000 }, RULES), judge = createCallJudge(again, RULES);
  assert.deepEqual(again, ROUND);
  assert.deepEqual([judge.wrong(0), judge.shownAt, judge.pass(SHOWN + 4100)], [false, SHOWN, 0]);
});

test("FA-E-64: Beim dritten Fehler kocht es über, auch wenn falsche und verpasste Rufe sich mischen", () => {
  const judge = createCallJudge(ROUND, RULES);
  let foam = { faults: 0, boiled: 0 };
  const add = (n) => { for (; n > 0; n--) foam = addFault(foam, 3); };
  add(judge.pass(7251));
  add(judge.call("leiser", judge.shownAt + 10) === "miss" ? 1 : 0);
  assert.deepEqual(foam, { faults: 2, boiled: 0 });
  add(judge.pass(judge.shownAt + 4101));
  assert.deepEqual(foam, { faults: 0, boiled: 1 });
});

test("FA-E-64: 300 Zufallsläufe: jede Bildfolge wertet gleich, und mehr Fehler als Fristen gibt es nie", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const random = randomFrom(seed), int = (from, to) => from + Math.floor(random() * (to - from + 1));
    const round = { call: "halt", leadMs: int(300, 4000), showMs: int(0, 900) }, rules = { deadlineMs: int(500, 5000), stayMs: int(0, 1500), againMs: int(300, 3000) };
    const calls = Array.from({ length: int(0, 8) }, () => [random() < 0.2 ? "halt" : "leiser", random() * 30_000]).sort((a, b) => a[1] - b[1]);
    const [first, ...others] = Object.values(FRAMES).map((frame) => play(calls, { round, rules, frame, seed, endMs: 30_000 }));
    for (const other of others) assert.deepEqual([other.faults, other.done, other.shownAt], [first.faults, first.done, first.shownAt], `Saat ${seed}`);
    // Zwischen zwei Fehlern liegen immer das Weitermachen, das Richtige und beide Übergänge.
    assert.ok(first.faults <= 1 + 30_000 / (rules.stayMs + rules.againMs + 2 * round.showMs), `Saat ${seed}: ${first.faults} Fehler`);
  }
});
