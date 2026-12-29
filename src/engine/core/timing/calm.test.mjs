// Ruhige Fassung und Unterbrechung der Zeitspiele (FA-E-85, FA-E-63, FA-E-64).
import test from "node:test";
import assert from "node:assert/strict";
import { beat, call, set, start, wait } from "./testTiming.mjs";

const slow = (n) => ({ before: [wait(400), set(`vor${n}`)], solved: [wait(400), set(`gut${n}`)], boiled: [wait(400), set(`ueber${n}`)] });
const ROUNDS = [slow(1), slow(2)], ALL = ["round.1", "round.2", "solved"];
const reach = (g, phase) => { while (g.open().phase !== phase) g.rt.tick(20); };
/** Wie man in Runde `n` (ab 0) in jede Phase kommt */
const INTO = {
  before: () => {}, play: (g) => reach(g, "play"),
  solved: (g) => { reach(g, "play"); g.win(); }, boiled: (g) => { reach(g, "play"); g.boil(); },
};
/** Liest das ruhige Gespräch bis zum Ende. Rückgabe: seine Knoten */
function talk(g) {
  const nodes = [];
  while (g.rt.state.dialog) { nodes.push(g.rt.state.dialog.node); g.send("skip"); g.send("choose", { option: "weiter" }); }
  return nodes;
}

test("FA-E-85: Ohne Zeitdruck führt aus jeder Runde und jeder Liste zu denselben Flags wie das fehlerfreie Spiel, das Gespräch beginnt an der passenden Runde", () => {
  const check = (make, n, phase) => {
    const g = start(make({}, ROUNDS), { frame: 20 }), where = `${g.open().kind} Runde ${n + 1} ${phase}`;
    if (n === 1) { INTO.solved(g); reach(g, "before"); }
    INTO[phase](g);
    assert.deepEqual([g.open().round, g.open().phase], [n, phase], where);
    assert.deepEqual([g.send("calmTiming"), g.open(), g.count("fertig")], [true, undefined, phase === "solved" && n === 1 ? 1 : 0], where);
    const from = phase === "solved" ? n + 1 : n;
    assert.deepEqual(talk(g), ["k1", "k2"].slice(from), where);
    assert.deepEqual([g.flags().filter((f) => !f.startsWith("boiled")), g.count("fertig"), g.count("danach"), g.count("timingClosed")], [ALL, 1, 1, 1], where);
    assert.equal(g.count("boiled"), phase === "boiled" ? 1 : 0, where);
    assert.deepEqual(g.log.filter((e) => e.includes(".")), [], where);
    // Die angefangene Liste kommt zu Ende, bevor das Gespräch beginnt.
    const mark = { before: `vor${n + 1}`, play: `vor${n + 1}`, solved: `gut${n + 1}`, boiled: `ueber${n + 1}` }[phase];
    assert.ok(`${g.log} dialogOpened`.split("dialogOpened")[0].includes(mark), where);
  };
  for (const make of [beat, call]) for (const n of [0, 1]) for (const phase of Object.keys(INTO)) check(make, n, phase);
});

test("FA-E-85: Das Gespräch gehört zur Liste, danach öffnet das Spiel nicht mehr. Ohne offenes Spiel gibt es keine ruhige Fassung", () => {
  const g = start(beat());
  g.send("calmTiming");
  assert.deepEqual([g.rt.busy, g.count("danach"), g.flags()], [true, 0, []], "Geschafft ist es erst nach dem Gespräch");
  assert.deepEqual([g.send("calmTiming"), g.send("recueTiming")], ["command.timing-closed", "command.timing-closed"]);
  talk(g);
  g.run({ type: "startTiming", timing: "spiel" });
  assert.deepEqual([g.open(), g.count("timingOpened")], [undefined, 1]);
});

test("FA-E-63: recueTiming kostet nichts, behält Fehler und übrige Durchgänge, zählt run weiter und liefert neue Schläge", () => {
  const g = start(beat({}, [{}], 3));
  g.hit(5000);
  g.hit(6000);
  g.hit(9000);
  g.hit(11000);
  g.until(12500);
  const { run, beat: { beats } } = g.open();
  assert.deepEqual([g.open().faults, beats.length], [2, 8]);
  assert.equal(g.send("recueTiming"), true);
  // Einmal zuhören, dann der angefangene dritte Durchgang von vorn
  assert.deepEqual([g.open().run, g.at(), g.open().beat.pass, g.open().faults], [run + 1, 0, 0, 2]);
  assert.deepEqual(g.open().beat.beats, [{ at: 1000, counts: false }, { at: 2000, counts: false }, { at: 5000, counts: true }, { at: 6000, counts: true }]);
  g.until(2000);
  g.send("recueTiming");
  assert.deepEqual([g.open().run, g.open().beat.beats.length], [run + 2, 4], "Noch einmal unterbrochen: dieselben Durchgänge");
  g.win();
  assert.equal(g.count("fertig"), 1);
});

test("FA-E-64: recueTiming beim Rufen: erst wieder alles richtig, dann derselbe Fehler mit voller Frist", () => {
  const g = start(call());
  g.shout(3200, "halt");
  g.until(g.open().call.shownAt + 2900);
  const { run } = g.open();
  g.send("recueTiming");
  assert.deepEqual([g.open().run, g.at(), g.open().faults, g.open().call], [run + 1, 0, 1, { act: "zu-laut", wrong: false, shownAt: 2150 }]);
  g.shout(2150 + 2950);
  assert.equal(g.verdicts(), "miss hit solved");
});

test("FA-E-63, FA-E-64: Außerhalb des Spielens hat recueTiming keine Wirkung", () => {
  for (const make of [beat, call]) {
    const g = start(make({}, [slow(1)])), { run } = g.open();
    assert.deepEqual([g.send("recueTiming"), g.open().run, g.open().phase], [true, run, "before"]);
  }
});
