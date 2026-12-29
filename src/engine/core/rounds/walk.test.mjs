// Tests des Rundgangs (FA-E-72): Weg, Aufenthalt an Störungen und Glocke. Ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { walkFlags, walkStandOf } from "../state/rounds.ts";
import { WALK_START, openWalk, stepWalk } from "./walk.ts";

// Weg von 5 Handlungen, drei Störungen zu 1, 2 und 3 Handlungen, Glocke nach 10
const round = {
  path: ["p1", "p2", "p3", "p4", "p5"].map((id) => ({ id })),
  tasks: { eins: { at: "p2", steps: 1 }, zwei: { at: "p3", steps: 2 }, drei: { at: "p4", steps: 3 } },
  bell: { after: 10 },
};
const open = (tasks, stand = WALK_START, def = round) => tasks.reduce((now, task) => openWalk(def, now, task), stand);
/** Geht `count` Schritte und liefert jeden einzeln */
const walk = (stand, count, def = round) => {
  const steps = [];
  for (let i = 0; i < count; i++) steps.push(stepWalk(def, steps.at(-1)?.stand ?? stand));
  return steps;
};
/** Schritt der Ankunft und ihr Ausgang, 0 ohne Ankunft */
const arrival = (steps) => { const i = steps.findIndex((s) => s.arrived); return [i + 1, steps[i]?.arrived]; };

test("FA-E-72: Jede Störung hält um ihre Handlungen auf, nur alle drei zusammen machen zu spät", () => {
  const cases = [
    [[], 5], [["eins"], 6], [["zwei"], 7], [["drei"], 8],
    [["eins", "zwei"], 8], [["eins", "drei"], 9], [["zwei", "drei"], 10], [["eins", "zwei", "drei"], 11],
  ];
  for (const [tasks, at] of cases) {
    const steps = walk(open(tasks), 14);
    assert.deepEqual(arrival(steps), [at, at > 10 ? "late" : "onTime"], tasks.join("+") || "keine");
    assert.equal(steps.filter((s) => s.arrived).length, 1);
    assert.deepEqual(steps.flatMap((s) => s.done.map((d) => d.task)), tasks);
    assert.deepEqual(steps.flatMap((s, i) => (s.bell ? [i + 1] : [])), at > 10 ? [10] : [], "Glocke");
  }
});

test("FA-E-72: Mit allen drei Störungen geschieht in jedem Schritt genau eins", () => {
  const steps = walk(open(["eins", "zwei", "drei"]), 11);
  assert.deepEqual(steps.map((s) => s.move ?? "Arbeit"),
    ["p1", "p2", "Arbeit", "p3", "Arbeit", "Arbeit", "p4", "Arbeit", "Arbeit", "Arbeit", "p5"]);
  assert.deepEqual(steps.map((s) => s.done.map((d) => d.task).join()),
    ["", "", "eins", "", "", "zwei", "", "", "", "drei", ""]);
});

test("FA-E-72: Eine Störung hinter der Figur hält 0 Handlungen auf und bleibt offen", () => {
  const passed = walk(WALK_START, 3).at(-1).stand;
  const steps = walk(open(["eins"], passed), 4);
  assert.deepEqual(arrival(steps), [2, "onTime"]);
  assert.deepEqual(steps.at(-1).stand.open, ["eins"]);
});

test("FA-E-72: Eine Störung dort, wo die Figur steht, hält sie die volle Dauer auf", () => {
  const here = walk(WALK_START, 4).at(-1).stand;
  assert.equal(here.at, "p4");
  assert.deepEqual(arrival(walk(open(["drei"], here), 6)), [4, "onTime"]);
});

test("FA-E-72: Dieselbe Störung zählt je Lauf einmal, offen wie erledigt", () => {
  let stand = open(["zwei", "zwei"]);
  stand = walk(stand, 4).at(-1).stand;
  assert.deepEqual([stand.at, stand.work], ["p3", { zwei: 1 }]);
  stand = walk(open(["zwei"], stand), 1).at(-1).stand;
  assert.deepEqual([stand.open, stand.done, stand.work], [[], ["zwei"], {}]);
  assert.equal(openWalk(round, stand, "zwei"), stand);
  assert.deepEqual(arrival(walk(stand, 4)), [2, "onTime"]);
});

test("FA-E-72: Nach der Ankunft geschieht nichts mehr, auch keine Glocke", () => {
  for (const tasks of [[], ["eins", "zwei", "drei"]]) {
    const there = walk(open(tasks), 11).at(-1).stand;
    for (const step of walk(there, 12)) assert.deepEqual(step, { stand: there, done: [], bell: false });
  }
});

test("FA-E-72: Zwei Störungen am selben Punkt kommen nacheinander, in der Reihenfolge der Datei", () => {
  const def = { ...round, tasks: { b: { at: "p2", steps: 2 }, a: { at: "p2", steps: 1 } } };
  const steps = walk(open(["a", "b"], WALK_START, def), 8, def);
  assert.deepEqual(steps.slice(2, 5).map((s) => s.done), [[], [{ task: "b" }], [{ task: "a" }]]);
  assert.deepEqual(arrival(steps), [8, "onTime"]);
});

test("FA-E-72: Unbekanntes zählt nicht: eine fremde Störung bleibt zu, von einem fremden Punkt geht es zum ersten", () => {
  for (const task of ["fremd", "constructor"]) assert.deepEqual(openWalk(round, WALK_START, task), WALK_START);
  assert.equal(stepWalk(round, { ...WALK_START, at: "fremd" }).move, "p1");
});

/** Spielstand nach `count` Schritten mit allen drei Störungen, gelesen mit einem Inhalt, dessen Glocke nach `after` schlägt */
const reread = (count, after) => {
  const old = { ...round, id: "runde", rule: "walk", figure: "gast" }, def = { ...old, bell: { after } };
  const flags = new Set(walkFlags(old, walk(open(["eins", "zwei", "drei"]), count, old).at(-1).stand));
  return { def, stand: walkStandOf(def, flags) };
};

test("FA-E-72: Schlug die Glocke schon, kommt die Figur zu spät, auch wenn neuer Inhalt sie später legt", () => {
  const { def, stand } = reread(10, 12), steps = walk(stand, 3, def);
  assert.deepEqual([stand.bell, stand.steps], [true, 10]);
  assert.deepEqual(arrival(steps), [1, "late"]);
  assert.equal(steps.some((s) => s.bell), false, "kein zweiter Schlag");
});

test("FA-E-72: Legt neuer Inhalt die Glocke früher, schlägt sie im nächsten Schritt, auch wenn er die Ankunft ist", () => {
  const def = { ...round, id: "runde", rule: "walk", figure: "gast" }, early = { ...def, bell: { after: 4 } };
  const last = walkStandOf(early, new Set(walkFlags(def, walk(WALK_START, 4, def).at(-1).stand)));
  assert.deepEqual([last.at, last.bell, last.steps], ["p4", false, 4]);
  assert.deepEqual(walk(last, 2, early).map((s) => [s.arrived, s.bell]), [["late", true], [undefined, false]]);
  const { def: soon, stand } = reread(8, 6); // noch bei der Arbeit
  assert.deepEqual(walk(stand, 4, soon).map((s) => [s.arrived, s.bell]), [[undefined, true], [undefined, false], ["late", false], [undefined, false]]);
});

test("FA-E-72: Ein Schritt lässt den alten Stand unberührt", () => {
  let stand = { steps: 0, open: ["eins", "zwei", "drei"], work: {}, done: [], bell: false };
  for (let i = 0; i < 12; i++) {
    const copy = structuredClone(stand), next = stepWalk(round, stand).stand;
    assert.deepEqual(stand, copy);
    stand = next;
  }
});
