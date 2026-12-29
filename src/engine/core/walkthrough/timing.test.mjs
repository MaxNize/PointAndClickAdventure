// Lösungsweg mit einem Zeitspiel (FA-E-63, FA-E-64, FA-E-85): Ein Schritt spielt das ganze Spiel, auf Wunsch mit Überkochen, und der Rekorder
// schreibt denselben Schritt.
import test from "node:test";
import assert from "node:assert/strict";
import { playWalkthrough } from "../../../../tools/content/demoPlay.mjs";
import { beat, call, calmTalk, FILES, lists, OPEN, say, set, start } from "../timing/testTiming.mjs";
import { recordWalkthrough } from "./recorder.ts";
import { DEFAULTS, playStep, settle } from "./settle.ts";
import { toCommand } from "./steps.ts";

const CHEST = { do: "interact", target: "hotspot-kiste", verb: "open" }, CALM = { do: "calmTiming" }, NEXT = { do: "choose", option: "weiter" };
const play = (extra = {}) => ({ do: "timing", ...extra }), ROUNDS = [lists(1), lists(2)];

/** Die Kiste öffnet das Zeitspiel, danach endet das Spiel. */
function walk(def, steps, options) {
  const files = { ...structuredClone(FILES), "content/timings/spiel.json": def, "content/dialogs/ruhig.json": calmTalk(def.rounds.length) };
  files["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs.open = [OPEN, { type: "endGame" }];
  return playWalkthrough(files, { schemaVersion: 1, steps: [CHEST, ...steps] }, options);
}
const DONE = ["round.1", "round.2", "solved"], timingFlags = ({ state }) => state.flags.filter((f) => f.startsWith("timing.")).map((f) => f.slice(13));

test("FA-E-63, FA-E-64: Lösungsweg spielt beide Arten fehlerfrei bis zum Ende, gleich bei 8, 50 und 200 ms je Bild", () => {
  for (const make of [beat, call]) for (const tickMs of [8, 50, 200]) {
    const r = walk(make({}, ROUNDS), [play()], { tickMs });
    assert.deepEqual([r.failure, r.ended, r.errors, timingFlags(r)], [undefined, true, [], DONE], `${make.name} ${tickMs}`);
    assert.ok(["vor1", "gut1", "vor2", "gut2", "fertig"].every((f) => r.state.flags.includes(f)) && !r.state.flags.includes("ueber"));
  }
});

test("FA-E-63, FA-E-64: „boil“ lässt die genannte Runde so oft überkochen, auch wenn danach alles von vorn beginnt", () => {
  for (const make of [beat, call]) for (const restart of ["round", "all"]) {
    const easy = { ...make().easy, after: 4 }, boiled = (boil) => { const r = walk(make({ restart, easy }, ROUNDS), [play({ boil })]); assert.equal(r.failure, undefined, r.failure?.message); return [timingFlags(r), ["ueber1", "ueber2"].filter((f) => r.state.flags.includes(f))]; };
    assert.deepEqual(boiled([0, 1]), [["boiled.1", ...DONE], ["ueber2"]]);
    assert.deepEqual(boiled([1, 2]), [["boiled.1", "boiled.2", "boiled.3", ...DONE], ["ueber1", "ueber2"]]);
  }
});

test("FA-E-85: Lösungsweg hält nach „rounds“ an und geht mit calmTiming im Gespräch der nächsten Runde weiter", () => {
  for (const make of [beat, call]) {
    const r = walk(make({}, ROUNDS), [play({ boil: [1], rounds: 1 }), CALM, NEXT]);
    assert.deepEqual([r.failure, r.ended, timingFlags(r), r.state.flags.filter((f) => f.startsWith("ruhig"))], [undefined, true, ["boiled.1", ...DONE], ["ruhig2"]]);
    const all = walk(make({}, ROUNDS), [CALM, NEXT, NEXT]);
    assert.deepEqual([all.failure, all.ended, timingFlags(all)], [undefined, true, DONE]);
  }
});

test("FA-E-63: Ein offenes Zeitspiel gilt als Ruhe, bis dahin vergeht keine Spielzeit. Ein anderer Schritt scheitert mit command.busy", () => {
  const g = start(beat({}, ROUNDS));
  assert.deepEqual([settle(g.rt, DEFAULTS), g.open().phase, g.at(), g.judged], [true, "play", 0, []]);
  const { failure } = walk(beat(), [CHEST]);
  assert.deepEqual([failure.code, failure.step], ["walkthrough.step-invalid", 1]);
  assert.match(failure.message, /command\.busy/);
});

test("FA-E-63, FA-E-64: Ein Schritt, der nicht aufgeht, nennt den Grund", () => {
  const why = (step, def = beat({}, ROUNDS)) => walk(def, [step]).failure?.message;
  assert.match(why(play({ boil: 1 })), /„boil“ ist 1/);
  assert.match(why(play({ boil: [1.5] })), /„boil“ ist \[1\.5\]/);
  assert.match(why(play({ rounds: -1 })), /„rounds“ ist -1/);
  assert.match(why(play({ boil: [0, 0, 1] })), /„boil“ verlangt aber noch Überkochen/);
  assert.match(why(play({ boil: [1] }), beat({ foam: 9 }, [{}], 1)), /Runde 1: Sie lässt sich nicht zum Überkochen bringen/);
  assert.match(walk(beat(), [play(), play()]).failure.message, /game\.ended|command\.timing-closed/);
  const g = start(beat(), { open: false });
  assert.equal(playStep(g.rt, play(), DEFAULTS).error.code, "command.timing-closed");
  assert.match(toCommand(play()).message, /„timing“ ist kein Befehl/);
  assert.match(toCommand({ do: "tanzen" }).message, /wait, timing$/);
});

/** Nimmt auf, was `act` im Spiel tut, und spielt es ab. Rückgabe: Schritte ab dem Öffnen, was fehlt, und beide Endzustände */
function record(def, act) {
  const files = { "content/timings/spiel.json": def };
  const make = () => start(def, { open: false, edit: (f) => { f["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs.open = [OPEN]; Object.assign(f, files); } });
  const g = make(), recorder = recordWalkthrough(g.rt), again = make();
  playStep(g.rt, CHEST, DEFAULTS);
  settle(g.rt, DEFAULTS);
  act(g);
  settle(g.rt, DEFAULTS);
  const { walkthrough: { steps }, untracked, atRest, state } = recorder.recording();
  for (const step of steps) { const r = playStep(again.rt, step, DEFAULTS); assert.ok(r.ok, `${JSON.stringify(step)} ${r.message}`); assert.ok(settle(again.rt, DEFAULTS)); }
  assert.deepEqual([atRest, steps[0]], [true, CHEST]);
  const flags = ({ flags: all }) => [...all].sort();
  return { steps: steps.slice(1), untracked, same: [flags(again.rt.state), flags(state)] };
}
const inPlay = (g) => settle(g.rt, DEFAULTS), round = (g) => { inPlay(g); g.win(); }, spill = (g) => { inPlay(g); g.boil(); };
const spoken = (n) => ({ before: [say("Hör zu."), set(`vor${n}`)], solved: [set(`gut${n}`), say("Gut.")], boiled: [say("Oh.")] });

test("FA-E-63, FA-E-64: Der Rekorder macht aus Schlägen, Rufen, Fehlern, Pausen und weggeklickten Sätzen einen Schritt, das Abspielen endet gleich", () => {
  const check = (def, act, steps) => {
    const r = record(def, act);
    assert.deepEqual([r.steps, r.untracked], [steps, []]);
    assert.deepEqual(...r.same);
  };
  for (const make of [beat, call]) {
    const def = make({}, [spoken(1), spoken(2)]);
    check(def, (g) => { round(g); round(g); }, [play()]);
    check(def, (g) => { spill(g); g.send("skip"); inPlay(g); g.send("recueTiming"); round(g); spill(g); spill(g); round(g); }, [play({ boil: [1, 2] })]);
    check(make({ restart: "all" }, [spoken(1), spoken(2)]), (g) => { round(g); spill(g); round(g); round(g); }, [play({ boil: [0, 1] })]);
  }
});

test("FA-E-85: Der Rekorder schreibt den Wechsel in die ruhige Fassung hinter die geschafften Runden", () => {
  const calm = (g, times) => { assert.equal(g.send("calmTiming"), true); for (let i = 0; i < times; i++) { settle(g.rt, DEFAULTS); assert.equal(g.send("choose", { option: "weiter" }), true); } };
  const check = (def, act, steps, lost = []) => {
    const r = record(def, act);
    assert.deepEqual([r.steps, r.untracked], [steps, lost]);
    if (lost.length === 0) assert.deepEqual(...r.same);
  };
  for (const make of [beat, call]) {
    const def = make({}, [spoken(1), spoken(2)]), quiet = make({}, [spoken(1), { ...spoken(2), before: [say("Hör zu.")] }]);
    check(def, (g) => { inPlay(g); calm(g, 2); }, [CALM, NEXT, NEXT]);
    check(def, (g) => { round(g); inPlay(g); calm(g, 1); }, [play({ rounds: 1 }), CALM, NEXT]);
    check(def, (g) => { spill(g); calm(g, 2); }, [play({ boil: [1], rounds: 0 }), CALM, NEXT, NEXT]);
    check(quiet, (g) => { round(g); calm(g, 1); }, [play({ rounds: 1 }), CALM, NEXT]); // mitten in „Gut.“
    check(def, (g) => { round(g); round(g); calm(g, 0); }, [play()]); // Es fehlt keine Runde mehr.
    check(def, (g) => { round(g); calm(g, 1); }, [play({ rounds: 1 }), CALM, NEXT], ["Befehl „calmTiming“, bevor die nächste Runde begann"]);
  }
});

test("FA-E-63: Schließt neuer Inhalt das Spiel, bevor es geschafft ist, steht das in untracked. Das nächste Spiel zählt neu", () => {
  const g = start(beat(), { open: false }), recorder = recordWalkthrough(g.rt), { content } = g.rt;
  g.run(OPEN);
  spill(g);
  g.rt.replaceContent({ ...content, timings: new Map() });
  g.rt.tick(50);
  g.rt.replaceContent(content);
  g.run(OPEN);
  for (const _ of [1, 2]) round(g);
  inPlay(g);
  assert.deepEqual(recorder.recording().walkthrough.steps, [play()]);
  assert.ok(recorder.recording().untracked.includes("Zeitspiel „spiel“ ging zu, bevor es geschafft war"));
});
