// Nach dem Überspringen (FA-E-41): Mit dem Schnitt steht der Raum am Ziel, ohne ihn läuft er weiter, und in einer Blende bleibt der
// alte Raum bis zur Schwelle, wie er ist.
import assert from "node:assert/strict";
import test from "node:test";
import type { Scene } from "../../world/sceneSchema.ts";
import { HOF, playScenes, point, run, STUBE, wait } from "./scenes/testScenes.ts";

const flag = (name: string) => ({ type: "setFlag", flag: name }), scene = (how: "gleiten" | "schnitt", x: number): Scene => ({ on: "cutscene", shots: [{ how, path: [point(0, [x, 1.7, 7])] }] });
const LAMP = { signals: { lampe: { when: { flag: "an" }, drives: [{ do: "glow", node: "part:glut", ms: 4000, on: 1, off: 0 }] } } };
const go = (room: string, spawn: string) => ({ type: "changeRoom", room, spawn });
const steps = [wait(1), flag("an"), wait(4)];

function play(t: Parameters<typeof playScenes>[0], more: Parameters<typeof playScenes>[1] = {}) {
  const game = playScenes(t, {
    hof: { mit: scene("schnitt", 1), fort: scene("schnitt", 1), danach: scene("gleiten", 4) }, edit(hof, stube) { Object.assign(hof, LAMP); Object.assign(hof.cameras.standard!, { follow: { center: 3, deadZone: 0, factor: 0.2 } }); Object.assign(stube, LAMP); },
    cutscenes: { mit: steps, ohne: steps, danach: [wait(9)], fort: [...steps, go(STUBE, "angekommen")], still: [...steps, go(STUBE, "angekommen")], wieder: [...steps, go(HOF, "zurueck")] }, ...more,
  }), { stage, runtime, events, actors, camera } = game;
  // Wie in startGame.ts: Jedes Flag gleicht den Raum ab, und wer im selben Raum neu ankommt, steht sofort dort.
  runtime.events.on("flagChanged", () => stage.sync(runtime.state));
  runtime.events.on("roomEntered", ({ room }) => { if (room === stage.active.id) { stage.sync(runtime.state, { snap: true, room }); actors.reset(room, { player: true }); } });
  let caught = 0;
  events.on("caughtUp", () => { caught++; });
  const glow = (room = HOF) => +stage.room(room).drives.glow.get("part:glut")!.toFixed(3);
  /** Höchstens so weit rückt die Kamera in einem Bild, m */
  const most = (sec: number) => { let at = camera.position.clone(), far = 0; game.wait(sec, () => { far = Math.max(far, camera.position.distanceTo(at)); at = camera.position.clone(); }); return far; };
  const start = (id: string, sec = 0.5) => { game.begin(run(id)); game.wait(sec); camera.userData.cut = false; };
  return { ...game, glow, most, start, caught: () => caught };
}

test("FA-E-41: Schneidet das Bild nach dem Überspringen, steht der Raum in demselben Bild am Ziel, und alle hören es einmal", (t) => {
  const game = play(t);
  game.start("mit");
  assert.equal(game.glow(), 0);
  game.skip(); game.step();
  assert.deepEqual([game.glow(), game.caught(), game.camera.userData.cut], [1, 1, true]);
  game.wait(1);
  assert.deepEqual([game.glow(), game.caught()], [1, 1]);
});

test("FA-E-41: Schneidet nichts, läuft nach dem Überspringen alles weiter, auch wenn später ein Schnitt kommt", (t) => {
  const game = play(t);
  game.start("ohne");
  game.skip(); game.step();
  assert.ok(game.glow() < 0.01);
  game.wait(1);
  const later = game.glow();
  assert.ok(later > 0.05 && later < 0.5, `${later}`);
  game.start("mit", 1 / 60);
  assert.ok(game.glow() < 0.5, "der Schnitt gehört nicht mehr zur übersprungenen Sequenz");
  assert.equal(game.caught(), 0);
});

test("FA-E-41: Läuft eine Sequenz zu Ende, springt nichts, auch nicht mit dem Schnitt am Ende", (t) => {
  const game = play(t, { cutscenes: { mit: [wait(1), flag("an"), wait(1)] } });
  game.start("mit", 2.2);
  assert.ok(game.glow() > 0 && game.glow() < 0.6, `${game.glow()}`);
  assert.equal(game.caught(), 0);
});

/** Letzte Szene des Spiels: Sie bleibt auf ihrem Bild stehen. */
const last = { ...scene("schnitt", 1), back: "stay", shots: [{ how: "schnitt", path: [point(0, [1, 1.7, 7])] }, { how: "schnitt", after: 2, path: [point(0, [5, 1.7, 7])] }] } as Scene;
const closing = { hof: { schluss: last }, cutscenes: { schluss: [wait(1), flag("an"), wait(2), { type: "endGame" }] } };
test("FA-E-41: Endet mit der übersprungenen Sequenz das Spiel, steht auch im letzten Bild alles am Ziel", (t) => {
  const game = play(t, closing);
  game.start("schluss");
  game.skip(); game.step();
  assert.deepEqual([game.runtime.state.ended, game.glow(), game.caught()], [true, 1, 1]);
});

test("FA-E-41: Läuft die letzte Sequenz bis zum Ende, springt nichts", (t) => {
  const game = play(t, closing);
  game.start("schluss", 3.2);
  assert.ok(game.runtime.state.ended && game.glow() > 0 && game.glow() < 1, `${game.glow()}`);
  assert.equal(game.caught(), 0);
});

test("FA-E-41: Führt die Sequenz mit einer Blende in den nächsten Raum, bleibt der alte bis zur Schwelle, wie er ist, der neue steht am Ziel", (t) => {
  const game = play(t);
  game.start("fort");
  game.skip();
  let seen = 0;
  for (let i = 0; i < 240 && game.stage.active.id === HOF; i++) { game.step(); if (game.stage.active.id !== HOF) break; seen++; assert.ok(game.glow() < 0.3, `Bild ${i}: ${game.glow()}`); assert.equal(game.caught(), 0); }
  assert.ok(seen > 5, "die Blende zeigt den alten Raum");
  assert.deepEqual([game.stage.active.id, game.glow(STUBE), game.caught()], [STUBE, 1, 1]);
  game.wait(2);
  assert.equal(game.caught(), 1);
});

test("FA-E-41: An der Schwelle gilt es auch, wenn beide Räume dieselbe Ansicht haben und die Kamera nicht springt", (t) => {
  const game = play(t, { edit(hof, stube) { Object.assign(hof, LAMP); Object.assign(stube, LAMP); } });
  game.start("still");
  const before = game.camera.position.clone();
  game.skip(); game.wait(2);
  assert.ok(game.camera.position.distanceTo(before) < 0.25);
  assert.deepEqual([game.stage.active.id, game.caught()], [STUBE, 1]);
});

test("FA-E-41: Führt sie ohne eigenes Bild in denselben Raum zurück, schneidet die Kamera auf den neuen Platz, statt hinzugleiten", (t) => {
  const game = play(t);
  game.start("wieder");
  game.skip(); game.step();
  assert.deepEqual([game.glow(), game.caught(), game.camera.userData.cut], [1, 1, true]);
  assert.ok(game.most(1) < 1e-3, "danach steht sie still");
});

test("FA-E-41: Spielt dieselbe Sequenz durch, gleitet die Kamera im Raum wie bisher", (t) => {
  const game = play(t, { cutscenes: { wieder: [wait(1), flag("an"), wait(1), go(HOF, "zurueck")] } });
  game.start("wieder", 1.5);
  const far = game.most(3);
  assert.ok(far > 1e-3 && far < 0.05, `${far} m in einem Bild`);
  assert.equal(game.caught(), 0);
});
