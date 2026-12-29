// Regeln des Taktspiels (FA-E-63). Ohne Browser.
import assert from "node:assert/strict";
import test from "node:test";
import { addFault, createBeatJudge, passMs, planBeats, recueBeats } from "./beat.ts";
import { FRAMES, playFrames, randomFrom } from "./play.fixture.mjs";

const RULES = { windowMs: 300, pace: 1 };
/** Ein Durchgang Zuhören, dann zwei, die zählen: Schläge bei 5, 6, 9 und 10 s */
const ROUND = { slotMs: 1000, slots: "-xx-", listen: 1, times: 2 };
const BEATS = [5000, 6000, 9000, 10_000];
const play = (presses, { round = ROUND, rules = RULES, ...how } = {}) =>
  playFrames(createBeatJudge(round, rules), presses.map((at) => ({ at, send: (judge) => judge.press(at) })), how);
/** Alle Schläge richtig, nur einer ist durch `presses` ersetzt */
const instead = (beat, ...presses) => BEATS.flatMap((at) => (at === beat ? presses : [at]));

test("FA-E-63: Ein Durchgang Zuhören und zwei gewertete ergeben Schläge bei 5, 6, 9 und 10 s", () => {
  const { beats, endMs } = planBeats(ROUND, 1);
  assert.deepEqual(beats.filter((b) => b.counts).map((b) => b.at), BEATS);
  assert.deepEqual(beats.filter((b) => !b.counts).map((b) => b.at), [1000, 2000]);
  assert.deepEqual([endMs, passMs(ROUND, 1)], [12_000, 4000]);
  assert.deepEqual(play(BEATS), { verdicts: ["hit", "hit", "hit", "hit"], faults: 0, done: true });
});

test("FA-E-63: 299 ms neben dem Schlag trifft, 301 ms ist genau ein Fehler, davor wie danach", () => {
  for (const beat of BEATS) for (const side of [-1, 1]) {
    assert.equal(play(instead(beat, beat + side * 299)).faults, 0, `${beat} ${side}`);
    const { verdicts, faults } = play(instead(beat, beat + side * 301));
    assert.deepEqual([faults, verdicts.filter((v) => v === "miss").length], [1, 1], `${beat} ${side}`);
  }
});

test("FA-E-63: Auslassen und ein Klick in der Pause kosten je einen Fehler, ein zu später Klick nicht noch einen", () => {
  assert.equal(play(instead(6000)).faults, 1);
  assert.equal(play([5000, 6000, 7000, 9000, 10_000]).faults, 1);
  assert.equal(play([5000, 6000, 6800, 7100, 7300, 9000, 10_000]).faults, 1, "höchstens einer je Platz");
  assert.deepEqual(play(instead(6000, 6450)), { verdicts: ["hit", "ignored", "hit", "hit"], faults: 1, done: true });
  assert.equal(play([]).faults, 4);
});

test("FA-E-63: Zu früh und dann richtig kostet einen Fehler, nicht zwei", () => {
  assert.deepEqual(play(instead(5000, 4600, 5000)), { verdicts: ["miss", "hit", "hit", "hit", "hit"], faults: 1, done: true });
});

test("FA-E-63: Ein Doppelklick ist ein Klick, auch über die Grenze zweier Plätze", () => {
  assert.deepEqual(play(instead(5000, 5000, 5120)).verdicts, ["hit", "ignored", "hit", "hit", "hit"]);
  // 6490 gehört noch zum ausgelassenen Schlag bei 6 s, 6530 schon zur Pause danach: zwei Plätze, aber nur ein Fehler
  assert.equal(play(instead(6000, 6490, 6530)).faults, 1);
  assert.deepEqual(play(instead(5000, 5000, 5200)), { verdicts: ["hit", "ignored", "hit", "hit", "hit"], faults: 0, done: true }, "zweimal richtig ist ein Treffer");
});

test("FA-E-63: Beim Zuhören kostet nichts etwas, Mitmachen trifft trotzdem", () => {
  assert.deepEqual(play([100, 1000, 2900, ...BEATS]), { verdicts: ["ignored", "hit", "ignored", "hit", "hit", "hit", "hit"], faults: 0, done: true });
});

test("FA-E-63: Ein Klick um den Rundenwechsel kostet weder in der alten noch in der neuen Runde etwas", () => {
  const old = createBeatJudge(ROUND, RULES);
  for (const at of BEATS) assert.equal(old.press(at), "hit");
  assert.equal(old.pass(11_999), 0);
  assert.equal(old.done, false, "erst am Ende des letzten Durchgangs");
  assert.equal(old.press(12_100), "ignored", "schon hinter dem Ende");
  old.pass(12_000);
  assert.equal(old.done, true);
  assert.deepEqual([old.press(11_000), old.pass(20_000)], ["ignored", 0], "danach zählt nichts mehr");
  // Beginnt die neue Runde mit einem Schlag, träfe ein später Klick der alten sonst deren ersten Platz.
  const next = createBeatJudge({ ...ROUND, slots: "x---" }, RULES);
  assert.deepEqual([-250, -1, 0].map((at) => next.press(at)), ["ignored", "ignored", "hit"]);
});

test("FA-E-63: Die Wertung hängt nicht von der Bildrate ab, auch nicht bei schwankender", () => {
  const presses = [4710, 5290, 5710, 6299, 7000, 8699, 10_301];
  const [fast, ...others] = Object.values(FRAMES).map((frame) => play(presses, { frame }));
  assert.equal(fast.faults, 3, "Pause bei 7 s, zu früh bei 8,7 s, zu spät bei 10,3 s");
  for (const other of others) assert.deepEqual(other, fast);
});

test("FA-E-63: Ein Klick, der bis 100 ms zu spät ankommt, zählt mit seiner eigenen Zeit", () => {
  for (const lateMs of [0, 50, 90]) assert.equal(play(BEATS.map((at) => at + 299), { lateMs }).faults, 0, `${lateMs} ms`);
});

test("FA-E-63: Ein langsameres Tempo streckt alle Schläge gleich", () => {
  const [normal, slow] = [1, 0.7].map((pace) => planBeats(ROUND, pace));
  slow.beats.forEach((b, i) => assert.ok(Math.abs(b.at - normal.beats[i].at / 0.7) < 1e-6));
  assert.ok(Math.abs(slow.endMs - 12_000 / 0.7) < 1e-6);
  const rules = { windowMs: 400, pace: 0.7 }, on = slow.beats.filter((b) => b.counts).map((b) => b.at);
  assert.equal(play(on.map((at) => at + 399), { rules }).faults, 0);
  assert.equal(play(on.map((at) => at + 401), { rules }).faults, 4);
});

test("FA-E-63: Ein langes Bild zählt jeden ausgelassenen Schlag, und fertig ist die Runde erst, wenn der letzte gewertet ist", () => {
  assert.equal(createBeatJudge(ROUND, RULES).pass(20_000), 4);
  const judge = createBeatJudge({ slotMs: 180, slots: "x", listen: 1, times: 1 }, { windowMs: 90, pace: 1 });
  assert.deepEqual([judge.pass(360), judge.done, judge.pass(371), judge.done], [0, false, 1, true]);
});

test("FA-E-63: Endlose Zeit wertet nichts und beendet nichts", () => {
  const judge = createBeatJudge(ROUND, RULES);
  assert.deepEqual([judge.pass(Infinity), judge.done, judge.press(5000)], [0, false, "hit"]);
});

test("FA-E-63: Nach einer Unterbrechung einmal zuhören, dann der angefangene Durchgang und alle übrigen", () => {
  const round = { ...ROUND, listen: 2, times: 3 }, left = (nowMs, pace = 1) => recueBeats(round, pace, nowMs);
  assert.deepEqual(left(0), { ...round, listen: 1, times: 3 });
  assert.deepEqual([7999, 8000, 11_999, 12_000, 16_000, 19_999, 20_100].map((at) => left(at).times), [3, 3, 3, 2, 1, 1, 1]);
  assert.deepEqual([12_000, 17_200].map((at) => left(at, 0.7).times), [3, 2], "langsamer dauert jeder Durchgang länger");
  // Zweimal hintereinander: Es zählt, was von der schon verkürzten Runde übrig ist.
  assert.deepEqual(recueBeats(left(12_000), 1, 8000), { ...round, listen: 1, times: 1 });
});

test("FA-E-63: Beim dritten Fehler kocht es über, danach beginnt die Zählung von vorn", () => {
  let foam = { faults: 0, boiled: 0 };
  const seen = Array.from({ length: 6 }, () => (foam = addFault(foam, 3)));
  assert.deepEqual(seen.map((f) => [f.faults, f.boiled]), [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2]]);
  assert.deepEqual(addFault({ faults: 0, boiled: 0 }, 1), { faults: 0, boiled: 1 });
});

test("FA-E-63: 300 Zufallsläufe: jede Bildfolge wertet gleich, je Platz höchstens ein Fehler, jeder Schlag ist gewertet", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const random = randomFrom(seed), int = (from, to) => from + Math.floor(random() * (to - from + 1));
    const slots = `${Array.from({ length: int(0, 6) }, () => (random() < 0.5 ? "x" : "-")).join("")}x`;
    const round = { slotMs: int(4, 15) * 100, slots, listen: int(1, 2), times: int(1, 3) }, rules = { windowMs: int(50, round.slotMs / 2 - 1), pace: random() < 0.5 ? 1 : 0.7 };
    const { beats, endMs } = planBeats(round, rules.pace), due = beats.filter((b) => b.counts);
    const presses = [...due.map((b) => b.at + (random() - 0.5) * 3 * rules.windowMs), ...Array.from({ length: 5 }, () => random() * endMs)].filter(() => random() < 0.8).sort((a, b) => a - b);
    const [first, ...others] = Object.values(FRAMES).map((frame) => play(presses, { round, rules, frame, seed, endMs: endMs + 5000 }));
    // Ob der Klick oder schon das Bild davor den Fehler meldet, darf wechseln. Treffer und Zahl der Fehler nicht.
    const result = ({ verdicts, faults, done }) => [verdicts.flatMap((v, i) => (v === "hit" ? [i] : [])), faults, done];
    for (const other of others) assert.deepEqual(result(other), result(first), `Saat ${seed}`);
    assert.equal(first.done, true, `Saat ${seed}`);
    assert.ok(first.faults <= slots.length * round.times, `Saat ${seed}: ${first.faults} Fehler`);
    const reached = due.filter((b) => presses.some((at) => Math.abs(at - b.at) <= rules.windowMs)).length;
    assert.ok(first.faults >= due.length - reached, `Saat ${seed}: Ausgelassenes ohne Fehler`);
  }
});
