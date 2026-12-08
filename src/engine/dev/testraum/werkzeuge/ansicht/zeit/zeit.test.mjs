// Tests zur Zeitsteuerung des Testraums (FA-DEV-20). Akzeptanzkriterium, Unit-Teil: „Vergangene Spielzeit = Tempo ×
// Echtzeit, Abweichung höchstens 1 %. In der Pause vergehen 0 ms, ein Einzelschritt ist genau 1 Frame.“ Jede Aussage
// gilt für den Kern (`onFrame`) und die Animation (`advance`) gleich, die letzten Tests prüfen das an GSAP selbst
// (gsapZeit.ts). Der E2E-Teil: e2e/testraum-zeit.spec.ts.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import gsap from "gsap";
import { acquireGsap } from "./gsapZeit.ts";
import { clampTempo, createTimeControl, DEFAULT_TIME, FRAME_MS, readTimeSetting, TEMPO_PRESETS, toToolValue } from "./zeit.ts";

/** Uhr von Hand: `frame(dt)` ruft den angemeldeten Frame mit `dt` Millisekunden Echtzeit. */
function manualClock() {
  let onFrame;
  return { clock: { start: (f) => ((onFrame = f), () => (onFrame = undefined)) }, frame: (dt) => onFrame?.(dt) };
}

/** Zeitsteuerung an der Uhr von Hand. Zeichnet die Spielzeit des Kerns (`ticks`) und der Animation (`animated`) auf. */
function harness(initial = DEFAULT_TIME) {
  const { clock, frame } = manualClock();
  const control = createTimeControl();
  let setting = initial;
  const ticks = [];
  const animated = [];
  const driver = { acquired: 0, released: 0 };
  const acquire = () => (driver.acquired++, { advance: (ms) => animated.push(ms), release: () => driver.released++ });
  const stop = control.wrap(clock, () => setting, acquire).start((ms) => ticks.push(ms));
  return { frame, control, ticks, animated, driver, stop, set: (s) => (setting = s) };
}

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
/** Echte Frames sind ungleich lang: 60 Hz mit Zittern, einzelne lange Frames. Zusammen 2000 ms. */
const REAL_FRAMES = [0, ...Array.from({ length: 110 }, (_, i) => [16.6, 15.9, 17.4, 16.8, 33.1][i % 5])];
const REAL_MS = sum(REAL_FRAMES);

test("FA-DEV-20: Vergangene Spielzeit = Tempo × Echtzeit, Abweichung höchstens 1 %", () => {
  for (const tempo of [...TEMPO_PRESETS, 0.15, 0.75, 1.5, 1.95]) {
    const h = harness({ paused: false, tempo });
    REAL_FRAMES.forEach(h.frame);
    const expected = tempo * REAL_MS;
    assert.ok(Math.abs(sum(h.ticks) - expected) <= 0.01 * expected, `Kern bei Tempo ${tempo}: ${sum(h.ticks)} statt ${expected}`);
    assert.ok(Math.abs(sum(h.animated) - expected) <= 0.01 * expected, `Animation bei Tempo ${tempo}`);
    assert.deepEqual(h.animated, h.ticks, "Kern und Animation bekommen dieselbe Spielzeit");
  }
});

test("FA-DEV-20: In der Pause vergehen 0 ms, für Kern und Animation", () => {
  const h = harness({ paused: true, tempo: 1 });
  REAL_FRAMES.forEach(h.frame);
  assert.equal(sum(h.ticks), 0);
  assert.equal(sum(h.animated), 0);
  assert.equal(h.ticks.length, 0, "Pause liefert keinen Frame an den Kern");
  // Weiter: Die Zeit läuft vom nächsten Frame an, ohne die Pause nachzuholen.
  h.set({ paused: false, tempo: 1 });
  h.frame(16);
  assert.deepEqual(h.ticks, [16]);
});

test("FA-DEV-20: ein Einzelschritt ist genau 1 Frame, unabhängig vom Tempo", () => {
  for (const tempo of [0.1, 1, 2]) {
    const h = harness({ paused: true, tempo });
    h.control.step();
    REAL_FRAMES.slice(0, 20).forEach(h.frame);
    assert.deepEqual(h.ticks, [FRAME_MS], `Kern bei Tempo ${tempo}`);
    assert.deepEqual(h.animated, [FRAME_MS], `Animation bei Tempo ${tempo}`);
    assert.equal(FRAME_MS, 1000 / 60);
  }
});

test("FA-DEV-20: drei Einzelschritte sind drei Frames, je einer pro Frame der Uhr; Schritte im Lauf verfallen", () => {
  const h = harness({ paused: true, tempo: 1 });
  h.control.step();
  h.control.step();
  h.control.step();
  [16, 17, 16, 16, 16].forEach(h.frame);
  assert.deepEqual(h.ticks, [FRAME_MS, FRAME_MS, FRAME_MS]);
  h.set({ paused: false, tempo: 1 });
  h.control.step();
  h.frame(16);
  h.set({ paused: true, tempo: 1 });
  h.frame(16);
  assert.deepEqual(h.ticks.slice(3), [16], "ein Schritt im Lauf wirkt nicht in der nächsten Pause nach");
});

test("FA-DEV-20: ohne Einstellung reicht die Uhr jeden Frame unverändert durch", () => {
  const h = harness();
  REAL_FRAMES.forEach(h.frame);
  assert.deepEqual(h.ticks, REAL_FRAMES);
});

test("FA-DEV-20: Animation an der Uhr: holen beim Start, zurückgeben beim Stopp, Zeit auch nach Ausnahme im Kern", () => {
  const { clock, frame } = manualClock();
  const animated = [];
  let released = 0;
  const acquire = () => ({ advance: (ms) => animated.push(ms), release: () => released++ });
  const stop = createTimeControl().wrap(clock, () => DEFAULT_TIME, acquire).start(() => {
    throw new Error("kaputt");
  });
  assert.throws(() => frame(16), /kaputt/);
  assert.deepEqual(animated, [16]);
  stop();
  assert.equal(released, 1);
  frame(16);
  assert.deepEqual(animated, [16]);
});

test("FA-DEV-20: Einstellung prüfen: ungültig gibt Vorgabe und testraum.zeit-invalid", () => {
  assert.deepEqual(readTimeSetting(undefined), { setting: DEFAULT_TIME });
  assert.deepEqual(readTimeSetting({ paused: true, tempo: 0.25 }).setting, { paused: true, tempo: 0.25 });
  assert.deepEqual(readTimeSetting({ tempo: 2 }).setting, { paused: false, tempo: 2 });
  for (const bad of [{ tempo: 0.05 }, { tempo: 2.5 }, { tempo: "1" }, { paused: "ja" }, { tempo: 1, extra: 1 }, [1], 3, null]) {
    const { setting, error } = readTimeSetting(bad);
    assert.deepEqual(setting, DEFAULT_TIME, JSON.stringify(bad));
    assert.equal(error?.code, "testraum.zeit-invalid", JSON.stringify(bad));
  }
  const value = { paused: true, tempo: 0.5 };
  assert.equal(readTimeSetting(value), readTimeSetting(value), "gleicher Wert, gleiches Ergebnis (je Frame gelesen)");
});

test("FA-DEV-20: Vorgabe steht nicht im Setup, Tempo bleibt in 0,1 bis 2", () => {
  assert.equal(toToolValue(DEFAULT_TIME), undefined);
  assert.deepEqual(toToolValue({ paused: false, tempo: 0.5 }), { paused: false, tempo: 0.5 });
  assert.deepEqual([clampTempo(0), clampTempo(0.35000000000000003), clampTempo(9), clampTempo(Number.NaN)], [0.1, 0.35, 2, 1]);
});

const rootTime = () => gsap.globalTimeline.rawTime();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// GSAP weckt seinen Ticker (in Node per setTimeout), sobald eine Zeitleiste läuft. Danach schlafen legen, sonst endet
// der Prozess nicht.
after(() => gsap.ticker.sleep());
const near = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-6, `${label}: ${actual} statt ${expected}`);

test("FA-DEV-20: GSAP an der Uhr: Pause 0 s, Einzelschritt genau 1/60 s, Tempo 0,5 halbiert, Rückgabe ohne Sprung", async () => {
  // Zeitleiste auf der GSAP-Wurzel wie im Keyframe-Player: x läuft in 10 s linear von 0 auf 100.
  const pose = { x: 0 };
  const tl = gsap.timeline({ repeat: -1 }).fromTo(pose, { x: 0 }, { x: 100, duration: 10, ease: "none", immediateRender: false }, 0);
  const errors = [];
  const { clock, frame } = manualClock();
  const control = createTimeControl();
  let setting = { paused: true, tempo: 1 };
  const stop = control.wrap(clock, () => setting, () => acquireGsap((e) => errors.push(e))).start(() => {});
  const [t0, x0] = [rootTime(), pose.x];
  await wait(100);
  [16, 17, 16].forEach(frame);
  assert.equal(rootTime(), t0, "Pause: Die Wurzel steht trotz Echtzeit, Ticker und Frames");

  control.step();
  frame(16);
  near(rootTime() - t0, 1 / 60, "Einzelschritt");
  near(pose.x - x0, 100 / 600, "die Zeitleiste folgt der Wurzel");

  setting = { paused: false, tempo: 0.5 };
  const t1 = rootTime();
  REAL_FRAMES.forEach(frame);
  near(rootTime() - t1, (0.5 * REAL_MS) / 1000, "Tempo 0,5");

  // Gespielt sind gut 1 s bei gut 0,1 s Echtzeit: Ohne Ausrichten spränge die Wurzel beim nächsten Tick zurück.
  const before = rootTime();
  stop();
  gsap.ticker.tick();
  assert.ok(Math.abs(rootTime() - before) <= 1 / 60, `Sprung nach der Rückgabe: ${rootTime() - before} s`);
  await wait(50);
  assert.ok(rootTime() > before, "danach treibt wieder der Ticker");
  assert.deepEqual(errors, []);
  tl.kill();
});

test("FA-DEV-20: zweite Übernahme von GSAP meldet testraum.zeit-gsap-busy und treibt nichts", () => {
  const codes = [];
  const report = (e) => codes.push(e.code);
  const first = acquireGsap(report);
  const second = acquireGsap(report);
  assert.deepEqual(codes, ["testraum.zeit-gsap-busy"]);
  const t0 = rootTime();
  second.advance(1000);
  second.release();
  assert.equal(rootTime(), t0, "die zweite Uhr treibt nicht");
  first.advance(FRAME_MS);
  near(rootTime() - t0, 1 / 60, "die erste Uhr treibt weiter");
  acquireGsap(report);
  assert.equal(codes.length, 2, "die Rückgabe der zweiten gibt die erste nicht frei");
  first.release();
  first.release();
  acquireGsap(report).release();
  assert.equal(codes.length, 2, "nach der Rückgabe ist GSAP wieder frei");
});
