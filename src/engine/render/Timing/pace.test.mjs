// Zeit bei offenem Zeitspiel: Klicks, Ruck, Pause, Tab und Fokus (FA-E-63, FA-E-64), mit echtem Kern und ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { afterOf, createTimingPace, pacedClock } from "./pace.ts";
import { beat, call, start } from "../../core/timing/testTiming.mjs";

/** Spiel mit Uhr: `frame` ist ein Bild, `got` die Zeit, die der Kern bekam, `cues` zählt `recueTiming` */
function paced(def) {
  const g = start(def), view = new EventTarget(), page = Object.assign(new EventTarget(), { visibilityState: "visible" }), got = [];
  const s = { now: 1000, held: false, cues: 0 }, { rt } = g;
  const runtime = { state: rt.state, dispatch(c) { if (c.type === "recueTiming") s.cues++; return rt.dispatch(c); } };
  const pace = createTimingPace({ runtime, held: () => s.held, now: () => s.now, page, view }), off = pace.watch();
  const frame = (ms) => { s.now += ms; pace.frame(ms, (to) => { got.push(to); rt.tick(to); }); };
  const run = (ms) => { for (let i = 0; i < ms; i += 50) frame(50); };
  const tab = (state) => { page.visibilityState = state; page.dispatchEvent(new Event("visibilitychange")); };
  return { ...g, s, pace, off, got, frame, run, tab, fire: (type) => view.dispatchEvent(new Event(type)) };
}

test("FA-E-63: Aus der Zeit eines Klicks wird `after`, begrenzt auf das, was der Kern annimmt, und um die Verzögerung des Bildes früher", () => {
  assert.deepEqual([afterOf(1020, 1000), afterOf(1020, 1000, 50), afterOf(9000, 1000), afterOf(0, 1000, 50)], [20, -30, 300, -150]);
  const { pace, frame } = paced(beat());
  frame(16);
  assert.deepEqual([pace.after(1026), pace.after(1026, 50), pace.after(1266), pace.after(1267)], [10, -40, 250, undefined]);
});

test("FA-E-63: 250 ms sind ein Bild, 251 ms ein Ruck: genau ein neuer Einstieg, dann höchstens 50 ms", () => {
  const { s, got, frame, open } = paced(beat());
  frame(250);
  assert.deepEqual([s.cues, got, open().at], [0, [250], 250]);
  frame(251);
  assert.deepEqual([s.cues, got, open().at], [1, [250, 50], 50]);
  frame(16);
  assert.deepEqual([s.cues, open().at], [1, 66]);
});

test("FA-E-63: Ein Ruck über zwei Schläge kostet keinen Fehler", () => {
  const { run, frame, open } = paced(beat());
  run(4900);
  frame(2000);
  run(300);
  assert.equal(open().faults, 0);
});

test("FA-E-64: In der Pause bekommt der Kern keine Zeit, danach steigt man genau einmal neu ein und Fehler bleiben", () => {
  const { s, pace, run, frame, open } = paced(call());
  run(7300);
  assert.equal(open().faults, 1);
  const { at, run: before } = open();
  s.held = true;
  run(20_000);
  assert.deepEqual([open().at, open().run, pace.after(s.now)], [at, before, undefined]);
  s.held = false;
  assert.equal(pace.after(s.now), undefined, "vor dem ersten Bild zählt noch kein Ruf");
  frame(16); frame(16);
  assert.deepEqual([s.cues, open().run, open().at, open().faults], [1, before + 1, 32, 1]);
  assert.equal(pace.after(s.now + 5), 5);
});

test("FA-E-63: Ein verdeckter Tab zählt wie eine Pause, auch wenn das erste Bild danach kurz ist", () => {
  const { s, pace, run, frame, tab } = paced(beat());
  run(1000);
  tab("hidden"); tab("visible");
  assert.equal(pace.after(s.now + 5), undefined, "ein Klick vor dem ersten Bild zählt nicht");
  frame(40); frame(40);
  assert.equal(s.cues, 1);
});

test("FA-E-63: Ohne Fokus steht das Zeitspiel, auch wenn das Fenster zu sehen ist. Ein Druck holt es zurück", () => {
  for (const back of ["focus", "pointerdown", "keydown"]) {
    const { s, run, fire, open } = paced(beat());
    run(1000);
    fire("blur");
    run(9000);
    assert.deepEqual([open().at, open().faults], [1000, 0]);
    fire(back);
    run(100);
    assert.deepEqual([s.cues, open().at], [1, 100], back);
  }
});

test("FA-E-63: Ohne offenes Zeitspiel ändert sich an der Uhr nichts, weder bei einem Ruck noch ohne Fokus", () => {
  const { s, got, frame, fire, send } = paced(beat({}, [{}]));
  send("calmTiming");
  got.length = 0;
  fire("blur"); frame(3000); fire("focus"); frame(400);
  assert.deepEqual([got, s.cues], [[3000, 400], 0]);
});

test("FA-E-63: In einer Liste kostet ein Ruck nur die Zeit, neu eingestiegen wird nicht", () => {
  const { s, got, frame, open } = paced(beat({}, [{ before: [{ type: "wait", ms: 500 }] }]));
  frame(5000);
  assert.deepEqual([s.cues, got, open().phase], [0, [50], "before"]);
});

test("FA-E-63: Die Uhr der 2D-Fassung hört mit dem Anhalten auch auf, auf das Fenster zu achten", () => {
  const calls = [], pace = { frame: (ms, give) => give(ms), watch: () => () => calls.push("weg") };
  let tick;
  const stop = pacedClock(pace, { start(f) { tick = f; return () => calls.push("steht"); } }).start((ms) => calls.push(ms));
  tick(16); stop();
  assert.deepEqual(calls, [16, "weg", "steht"]);
});
