// Raumwechsel ohne Tür, Bild für Bild: Blende, Schnitt, Sperre der Eingaben, Startpunkt, Vorwärmen, Überspringen.
import assert from "node:assert/strict";
import test from "node:test";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { rideLight } from "../features/light/rideLight.ts";
import { withDoor } from "../features/director/scenes/testScenes.ts";
import { createHearing, CUT_SEC } from "../features/sound/hearing.ts";
import { createCutWatch } from "../render/cut.ts";
import type { SceneEvents } from "./context.ts";
import { createLeap, SKIP_SEC } from "./leap.ts";
import { brightness } from "./passage.ts";
import { HOF, playPassages, STUBE } from "./testPassages.ts";

const STEP = 1 / 50;
/** „Bewegung verringern“. Der Code fragt das System nur einmal nach der Liste, deshalb gibt es sie auch hier nur einmal. */
let calm = false;
Object.assign(globalThis, { matchMedia: () => ({ get matches() { return calm; } }), location: { search: "" } });
const near = (a: { distanceTo(b: never): number }, b: object, what: string) => assert.ok(a.distanceTo(b as never) < 1e-6, `${what}: ${a.distanceTo(b as never)} m daneben`);

test("FA-E-31: Blende: erst ganz dunkel, dann erst der neue Raum, die Figur steht am Startpunkt, so lange nimmt das Spiel nichts an", (t) => {
  const game = playPassages(t), { stage, runtime, look, host } = game, eye = game.camera.position.clone();
  game.go(STUBE, "angekommen");
  assert.deepEqual([runtime.state.room, stage.active.id, host.held], [STUBE, HOF, true], "der Kern ist voraus, das Bild noch nicht");
  const body = game.actors.view("player")!.root.position.clone(), seen: { room: string; light: number }[] = [];
  while (host.held && seen.length < 100) {
    game.frame(STEP);
    seen.push({ room: game.visible().join("+"), light: look.exposure });
    if (stage.active.id === HOF) { near(game.camera.position, eye, "Kamera im alten Raum"); near(game.actors.view("player")!.root.position, body, "Figur im alten Raum"); }
  }
  assert.ok(Math.abs(seen.length * STEP - 0.8) < 2 * STEP, `${(seen.length * STEP).toFixed(2)} s`);
  const turn = seen.findIndex((s) => s.room === STUBE), before = seen.slice(0, turn), after = seen.slice(turn);
  assert.ok(turn > 0 && before.every((s) => s.room === HOF) && after.every((s) => s.room === STUBE), "immer genau ein Raum");
  assert.equal(after[0]!.light, 0, "das erste Bild des neuen Raums ist schwarz");
  assert.ok(before.every((s, i) => i === 0 || s.light < before[i - 1]!.light) && after.every((s, i) => i === 0 || s.light >= after[i - 1]!.light), "kein Flackern");
  assert.equal(look.exposure, 1);
  const { x, y } = runtime.state.player;
  assert.deepEqual([x, y], [400, 500]);
  near(game.actors.view("player")!.root.position, stage.active.frame.toWorld([x, y]), "Startpunkt");
  assert.deepEqual(game.log, ["start", "threshold", "end"].map((p) => `${p} ${HOF} ${STUBE} blende`));
});

test("FA-E-31: Schnitt aus einer Sequenz: im selben Bild steht der andere Raum, hell, und die Bildkette erfährt davon", (t) => {
  const game = playPassages(t), jumped = createCutWatch(game.camera);
  game.go(STUBE, "angekommen");
  while (game.travel.active) { game.frame(STEP); jumped(); }
  game.log.length = 0;
  game.frame(STEP);
  assert.deepEqual([jumped(), game.travel.skipped], [false, 0]);
  game.runtime.runEffects([{ type: "startCutscene", cutscene: "probe-rueckweg" }]);
  assert.equal(game.runtime.state.room, HOF);
  game.frame(STEP);
  assert.deepEqual([game.visible(), game.look.exposure, game.host.held, game.travel.active], [[HOF], 1, false, false]);
  assert.ok(game.travel.skipped > 0, "Stimmung und Licht blenden nicht nach");
  assert.equal(jumped(), true, "beide Räume haben dieselbe Kamera, trotzdem gilt es als Schnitt");
  assert.deepEqual(game.log, ["start", "threshold", "end"].map((p) => `${p} ${STUBE} ${HOF} schnitt`));
  game.frame(STEP);
  assert.deepEqual([jumped(), game.travel.skipped], [false, 0]);
  assert.ok(game.runtime.state.ended, "die Sequenz läuft danach weiter");
});

for (const door of [false, true]) test(`FA-E-31: Ist der neue Raum noch nicht vorgewärmt, bleibt der alte hell im Bild, ${door ? "an der Tür mit „Bewegung verringern“" : "ohne Tür"}, erst dann beginnt die Blende`, (t) => {
  calm = door;
  t.after(() => { calm = false; });
  const game = playPassages(t, { ready: [HOF], ...(door && { edit: withDoor }) }), { look, travel, stage } = game, hearing = createHearing(stage), eye = game.camera.position.clone(), heard: string[] = [];
  game.events.on("transit", (e) => hearing.through(e, (name) => heard.push(name)));
  game.go(STUBE, "angekommen");
  for (let i = 0; i < 100; i++) { game.frame(STEP); assert.deepEqual([game.visible(), look.exposure, travel.waiting, game.host.held, hearing.of(HOF)], [[HOF], 1, true, true, "open"], `Bild ${i}`); }
  near(game.camera.position, eye, "Kamera");
  assert.deepEqual([game.log, heard], [[`wait ${HOF} ${STUBE} blende`], []], "zu hören ist noch nichts vom Wechsel");
  game.ready.push(STUBE);
  let sec = 0, light = 1;
  while (travel.active && sec < 5) { game.frame(STEP); sec += STEP; assert.ok(Math.abs(look.exposure - light) < 0.2, `Helligkeit springt von ${light} auf ${look.exposure}`); light = look.exposure; }
  assert.ok(Math.abs(sec - 0.8) < 2 * STEP, `die ganze Blende, nicht nur der Rest: ${sec.toFixed(2)} s`);
  assert.deepEqual(game.log.slice(1), ["start", "threshold", "end"].map((p) => `${p} ${HOF} ${STUBE} blende`));
  assert.deepEqual([game.visible(), look.exposure, heard], [[STUBE], 1, door ? ["tuer-auf", "tuer-zu"] : []]);
});

test("FA-E-31: Beginnt in einer Blende schon der Wechsel in einen Raum, der noch lädt, wird der alte Raum wieder hell", (t) => {
  const game = playPassages(t, { edit: (_hof, stube) => { stube.passages![HOF] = { how: "blende", ms: 800 }; } }), { look, ready, travel } = game;
  game.go(STUBE, "angekommen");
  for (let i = 0; i < 10; i++) game.frame(STEP);
  const dim = look.exposure;
  ready.length = 0;
  travel.start(STUBE, HOF);
  game.frame(STEP);
  assert.ok(dim < 0.6 && look.exposure > dim && look.exposure < dim + 0.2, `${dim} → ${look.exposure}`);
  for (let i = 0; i < 100; i++) game.frame(STEP);
  assert.deepEqual([game.visible(), look.exposure, travel.waiting], [[HOF], 1, true]);
  travel.finish();
  assert.deepEqual([travel.active, game.host.held, game.log.slice(-3)], [false, false, ["start", "threshold", "end"].map((p) => `${p} ${HOF} ${HOF} blende`)], "auch ein Abbruch meldet alles der Reihe nach");
});

test("FA-E-31: Vor einem Schnitt steht so lange der alte Raum", (t) => {
  const cut = playPassages(t, { ready: [HOF], edit: (hof) => { hof.passages![STUBE] = { how: "schnitt" }; } });
  cut.go(STUBE, "angekommen");
  cut.frame(STEP);
  assert.deepEqual([cut.visible(), cut.look.exposure, cut.travel.waiting], [[HOF], 1, true]);
});

test("FA-E-31: Was ohne Raumteil läuft, geht erst los, wenn der neue Raum zu sehen ist, und dann ganz von vorn", (t) => {
  const wagen = { asset: "probe-klingel", body: "pivot:x", legs: { a: 0, b: 0, c: 0 }, path: [[200, 400], [1000, 400]], speed: 1, stride: 1 };
  const game = playPassages(t, { edit: (_hof, stube) => { stube.walkers = { wagen }; } }), { root } = game.stage.room(STUBE).asset("probe-klingel")!;
  game.go(STUBE, "angekommen");
  while (game.stage.active.id === HOF) game.frame(STEP);
  assert.ok(root.position.x < 1.01, `ist im Dunkeln schon bis ${root.position.x} m gekommen`);
  for (let i = 0; i < 50; i++) game.frame(STEP);
  assert.ok(root.position.x > 1.2, `steht bei ${root.position.x} m`);
});

test("FA-E-31: ein Klick macht die Blende doppelt so schnell, und wer sofort weitergeht, sieht den Raum dazwischen nicht", (t) => {
  const fast = playPassages(t);
  fast.go(STUBE, "angekommen");
  fast.travel.hurry();
  let frames = 0;
  while (fast.travel.active) { fast.frame(STEP); frames++; }
  assert.ok(Math.abs(frames * STEP - 0.4) < 2 * STEP, `${(frames * STEP).toFixed(2)} s`);
  const back = playPassages(t, { edit: (_hof, stube) => { stube.passages![HOF] = { how: "blende", ms: 400 }; } });
  back.go(STUBE, "angekommen");
  for (let i = 0; i < 5; i++) back.frame(STEP);
  const light = back.look.exposure;
  back.go(HOF, "zurueck");
  back.frame(0);
  assert.equal(back.look.exposure, light, "die Blende geht von der jetzigen Helligkeit aus weiter");
  while (back.travel.active) { back.frame(STEP); assert.deepEqual(back.visible(), [HOF]); }
  assert.deepEqual([back.host.held, back.look.exposure, back.stage.active.id], [false, 1, HOF]);
});

test("FA-E-31: verbindet nichts zwei Räume, etwa bei einem geladenen Spielstand, blendet es je eine Viertelsekunde ab und auf", (t) => {
  const game = playPassages(t, { edit: (hof) => { delete hof.passages; } });
  game.go(STUBE, "angekommen");
  game.frame(0.2);
  assert.deepEqual([game.visible(), game.host.held], [[HOF], true]);
  game.frame(0.1);
  assert.deepEqual([game.visible(), game.host.held], [[STUBE], true]);
  game.frame(0.3);
  assert.deepEqual([game.look.exposure, game.host.held], [1, false]);
});

test("FA-E-31: ohne Tür springt das Licht der Figuren mit dem Bild, durch die Tür blendet es wie bisher", () => {
  const of = (passage?: { how: "schnitt" }) => {
    const calls: string[] = [], group = { between: () => void calls.push("between"), follow: (_: string, o?: { snap?: boolean }) => void calls.push(`follow ${o?.snap}`), arrive: () => void calls.push("arrive") };
    for (const phase of ["start", "threshold", "end"] as const) rideLight(group, { phase, from: HOF, to: STUBE, ...(passage && { passage }) });
    return calls;
  };
  assert.deepEqual(of(), ["between", "follow false", "arrive"]);
  assert.deepEqual(of({ how: "schnitt" }), ["follow true", "arrive", "arrive"]);
});

test("FA-E-31: Klang: Bei einer Blende verklingt erst der alte Raum, dann kommt der neue, danach dringt nichts herüber", (t) => {
  const { stage } = playPassages(t), hearing = createHearing(stage), passage = { how: "blende", ms: 800 } as const, both = () => [hearing.of(HOF), hearing.of(STUBE), hearing.seconds];
  assert.deepEqual(both(), ["open", "off", undefined]);
  hearing.ride({ phase: "start", from: HOF, to: STUBE, passage });
  assert.deepEqual(both(), ["off", "off", 0.4]);
  stage.setActive(STUBE);
  hearing.ride({ phase: "threshold", from: HOF, to: STUBE, passage });
  assert.deepEqual(both(), ["off", "open", 0.4]);
  hearing.ride({ phase: "end", from: HOF, to: STUBE, passage });
  assert.deepEqual(both(), ["off", "open", undefined]);
});

test("FA-E-36: Klang: Mit „Bewegung verringern“ hört man die Tür am Anfang der Blende im alten Raum aufgehen und am Ende im neuen zufallen", (t) => {
  calm = true;
  t.after(() => { calm = false; });
  const game = playPassages(t, { edit: withDoor }), { stage, look } = game, hearing = createHearing(stage), heard: unknown[] = [];
  game.events.on("transit", (e) => hearing.through(e, (name, here, beyond) => heard.push([name, here, beyond, hearing.of(here), look.exposure])));
  game.go(STUBE, "angekommen");
  assert.deepEqual([heard, hearing.of(HOF), hearing.seconds], [[["tuer-auf", HOF, STUBE, "open", 1]], "off", 0.4], "danach verklingt der alte Raum samt der Klinke");
  while (game.travel.active) game.frame(STEP);
  assert.deepEqual(heard.slice(1), [["tuer-zu", STUBE, HOF, "open", 1]]);
});

test("FA-E-31: Klang: Ein Schnitt bricht ihn im selben Bild ab, danach gilt wieder die übliche Dauer", (t) => {
  const { stage } = playPassages(t), hearing = createHearing(stage), passage = { how: "schnitt" } as const;
  hearing.ride({ phase: "start", from: STUBE, to: HOF, passage });
  assert.equal(hearing.seconds, undefined, "der alte Raum klingt weiter, solange er zu sehen ist");
  // Schwelle und Ende liegen im selben Bild, erst danach fragt das Mischpult.
  hearing.ride({ phase: "threshold", from: STUBE, to: HOF, passage });
  hearing.ride({ phase: "end", from: STUBE, to: HOF, passage });
  assert.deepEqual([hearing.of(HOF), hearing.of(STUBE), hearing.seconds, hearing.fade(2.5)], ["open", "off", CUT_SEC, CUT_SEC]);
  hearing.done();
  assert.deepEqual([hearing.seconds, hearing.fade(2.5)], [undefined, 2.5]);
});

test("FA-E-31: was sonst überblendet, springt genau einmal je Wechsel ohne Tür, an der Tür nie", () => {
  const events = createEventBus<SceneEvents>(), leap = createLeap(events), ride = { from: HOF, to: STUBE };
  events.emit("transit", { ...ride, phase: "threshold" });
  assert.equal(leap.take(), 0);
  events.emit("transit", { ...ride, phase: "start", passage: { how: "schnitt" } });
  assert.equal(leap.take(), 0);
  events.emit("transit", { ...ride, phase: "threshold", passage: { how: "schnitt" } });
  assert.deepEqual([leap.take(), leap.take()], [SKIP_SEC, 0]);
});

test("FA-E-41: steht nach dem Überspringen alles am Ziel, springt auch, was dahinter noch einmal blendet, genau einmal", () => {
  const events = createEventBus<SceneEvents>(), leap = createLeap(events);
  events.emit("caughtUp", {});
  assert.deepEqual([leap.take(), leap.take()], [SKIP_SEC, 0]);
  leap.dispose();
  events.emit("caughtUp", {});
  assert.equal(leap.take(), 0);
});

test("FA-E-31: die Helligkeit der Blende läuft weich von 0 bis 1", () => {
  assert.deepEqual([brightness(-1), brightness(0), brightness(1), brightness(2)], [0, 0, 1, 1]);
  for (let x = 0; x < 1; x += 0.05) assert.ok(brightness(x + 0.05) > brightness(x));
});
