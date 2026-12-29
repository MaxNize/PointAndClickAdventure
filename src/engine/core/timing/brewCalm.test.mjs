// Brauen ohne Zeitdruck (FA-E-85): derselbe Kessel, nur Stufe und Reihenfolge zählen.
import assert from "node:assert/strict";
import test from "node:test";
import { brew, ITEMS, pot, ROUNDS, SWAY } from "./testBrewing.mjs";
import { lists, set, wait } from "./testTiming.mjs";

const ALL = ["round.1", "round.2", "round.3", "round.4", "solved"];
const slow = (n) => ({ before: [wait(400), set(`vor${n}`)], solved: [wait(400), set(`gut${n}`)], boiled: [wait(400), set(`ueber${n}`)] });
const reach = (g, phase) => g.wait(() => g.open().phase === phase, 20);
/** Spielt ohne Eile zu Ende: eine passende Stufe, warten, hineingeben */
function calmly(g) {
  while (g.open()) {
    reach(g, "play");
    const { round, run } = g.open(), { item } = ROUNDS[round];
    g.flame(1);
    if (item) { g.wait(() => g.heat().ready && g.heat().fits); g.drop(item); }
    g.wait(() => g.open()?.run !== run);
  }
}
/** Wartet eine Minute, auch auf der größten Flamme: Hitze und Runde bleiben, es kommt kein Fehler dazu. */
function stay(g, where, boiled) {
  reach(g, "play");
  const { round, faults } = g.open();
  g.flame(3);
  g.rest(5000);
  const { heat } = g.heat();
  g.rest(60_000);
  assert.deepEqual([g.open().round, g.open().faults, g.heat().flame, g.count("boiled")], [round, faults, 3, boiled], where);
  assert.ok(Math.abs(g.heat().heat - heat) < 1e-3, where);
}
const def = () => brew({ sway: SWAY, harder: { by: 0.03, when: [{ flag: "a" }, { flag: "b" }, { flag: "c" }] } }, [1, 2, 3, 4].map(slow)), flags = ["a", "b", "c"];

test("FA-E-85: Beim Brauen geht es aus jeder Runde und jeder Liste ohne Zeitdruck weiter, 60 s Warten ändern nichts, am Ende stehen dieselben Flags wie fehlerfrei", () => {
  const clean = pot(def());
  clean.finish();
  assert.deepEqual(clean.flags(), ALL);
  for (let round = 0; round < 4; round++) for (const phase of ["before", "play", "solved", "boiled"]) {
    const g = pot(def(), { flags }), where = `Runde ${round + 1} ${phase}`;
    for (let i = 0; i < round; i++) { reach(g, "play"); g.win(); }
    if (phase !== "before") reach(g, "play");
    if (phase === "boiled") g.burn();
    if (phase === "solved") g.cook(() => { const { heat, phase: p } = g.open(); if (p === "play" && heat.ready && heat.fits) g.drop(ROUNDS[round].item); return p === "solved"; });
    assert.deepEqual([g.open().round, g.open().phase], [round, phase], where);
    assert.deepEqual([g.send("calmTiming"), g.heat().calm, g.open().phase], [true, true, phase], where);
    if (round === 3 && phase === "solved") g.wait(() => !g.open()); else stay(g, where, phase === "boiled" ? 1 : 0);
    calmly(g);
    assert.deepEqual([g.flags().filter((f) => !f.startsWith("boiled")), g.count("fertig"), g.count("danach"), g.count("timingClosed"), g.held()], [ALL, 1, 1, 1, ITEMS], where);
  }
});

test("FA-E-85: Beim Brauen ist sofort fertig, was gerade zieht, und keine Zutat ändert mehr die Hitze", () => {
  const g = pot(brew({}, [lists(1), lists(2)]));
  g.win();
  g.ready();
  g.drop("leim");
  assert.equal(g.open().round, 1);
  g.send("calmTiming");
  assert.deepEqual([g.open().round, g.count("gut2"), g.heat().pulls, g.sound.slice(-2)], [2, 1, undefined, ["hit leim", "solved"]]);
  g.flame(1);
  g.rest(5000);
  const { heat } = g.heat();
  assert.ok(Math.abs(heat - 0.34) < 1e-3, "Die Last des Leims ist weg");
  g.drop("salbe");
  assert.deepEqual([g.open().round, g.heat().heat], [3, heat]);
  g.rest(3000);
  assert.ok(Math.abs(g.heat().heat - 0.34) < 1e-3, "Auch die Salbe ändert nichts");
});

test("FA-E-85: Ohne Zeitdruck zählen Stufe und Reihenfolge weiter, drei Fehler kochen über, der ruhige Kessel bleibt", () => {
  const g = pot();
  g.send("calmTiming");
  g.win();
  for (const [flame, item] of [[1, "salbe"], [3, "leim"], [0, "leim"]]) { g.flame(flame); g.rest(4000); g.drop(item); }
  assert.deepEqual([g.sound.slice(1), g.open().round, g.heat().calm, g.flags()], [["miss salbe", "miss leim", "boiled leim"], 0, true, ["boiled.1", "calm"]]);
  g.send("leaveTiming");
  g.enter();
  assert.equal(g.heat().calm, true, "auch nach dem Zurücktreten");
  assert.equal(g.send("calmTiming"), true);
  calmly(g);
  assert.deepEqual(g.flags(), ["boiled.1", ...ALL]);
});

test("FA-E-66, FA-E-85: Fehlt nur noch das Ende, holt das nächste startTiming es einmal nach, und Fehler und ruhiger Kessel sind weg", () => {
  const g = pot(brew(), { flags: ["round.1", "round.2", "round.3", "round.4", "fault.1", "calm"].map((f) => `timing.spiel.${f}`) });
  g.rest(500);
  assert.deepEqual([g.open(), g.rt.busy, g.count("timingOpened"), g.count("fertig"), g.count("danach"), g.flags()], [undefined, false, 0, 1, 1, ALL]);
});
