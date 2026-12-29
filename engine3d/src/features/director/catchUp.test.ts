// Nach dem Überspringen (FA-E-41): Hatte die Sequenz ein eigenes Bild, steht der Raum im nächsten Bild am Ziel, auch wenn die Kamera
// schon dort steht. Ohne eigenes Bild läuft er weiter, und in einer Blende bleibt der alte bis zur Schwelle, wie er ist.
import assert from "node:assert/strict";
import test from "node:test";
import type { Scene } from "../../world/sceneSchema.ts";
import { createScene } from "./scene.ts";
import { HOF, PARTNER, playScenes, point, run, say, STUBE, wait, withDoor } from "./scenes/testScenes.ts";

// Erst danach, testScenes.ts tauscht es gegen ein leeres Spiel
const { default: extras } = await import("@game");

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
  const home = { position: camera.position.clone(), target: camera.position.clone().add(camera.getWorldDirection(camera.position.clone())), fov: camera.fov };
  return { ...game, home, glow, most, start, caught: () => caught };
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

test("FA-E-41: Hatte die Sequenz kein eigenes Bild, läuft nach dem Überspringen alles weiter, auch wenn später ein Schnitt kommt", (t) => {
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

/** Die Standardansicht des Hofs als Bild einer Szene */
function homeShot(t: Parameters<typeof playScenes>[0], more: Parameters<typeof play>[1] = {}): Scene {
  const game = play(t, more);
  game.wait(0.1);
  const { position, target } = game.pose();
  return { on: "cutscene", shots: [{ how: "schnitt", path: [point(0, [...position], [...target], game.camera.fov)] }, { how: "schnitt", after: 3, path: [point(0, [1, 1.7, 7])] }] };
}
test("FA-E-41: Steht die Kamera beim Überspringen schon auf der Endansicht, bleibt sie dort, und der Raum steht trotzdem sofort am Ziel", (t) => {
  const game = play(t, { hof: { steht: homeShot(t) }, cutscenes: { steht: steps } });
  game.start("steht");
  const before = game.camera.position.clone();
  game.skip(); game.step();
  assert.deepEqual([game.glow(), game.caught(), game.camera.userData.cut], [1, 1, true]);
  assert.ok(game.camera.position.distanceTo(before) < 1e-3 && game.most(1) < 1e-3, "die Kamera bleibt stehen");
});

test("FA-E-41: Steht die Spielfigur am Ende woanders, steht sie sofort dort, und die Kamera schneidet mit, statt hinzugleiten", (t) => {
  const game = play(t, { hof: { steht: homeShot(t) }, cutscenes: { steht: [wait(1), flag("an"), { type: "walkTo", x: 550, y: 700 }] } });
  game.start("steht");
  const body = game.actors.view("player")!, from = body.root.position.clone();
  const before = game.camera.position.clone();
  game.skip(); game.step();
  const gone = body.root.position.distanceTo(from);
  assert.ok(gone > 0.6 && gone < 2.5, `${gone.toFixed(2)} m: So weit liefe sie sonst zu Fuß`);
  assert.ok(body.root.position.distanceTo(body.home!().position) < 1e-6);
  assert.ok(game.camera.position.distanceTo(before) > 0.05, "der Test braucht einen neuen Platz");
  assert.ok(game.most(1) < 1e-3, "danach steht sie still");
  assert.deepEqual([game.glow(), game.caught()], [1, 1]);
});

test("FA-E-41: Eine Szene, die nur die Standardansicht zeigt, hat kein eigenes Bild, alles läuft weiter", (t) => {
  const game = play(t, { hof: { nur: { on: "cutscene", shots: [{ how: "schnitt", path: "standard" }] } }, cutscenes: { nur: steps } });
  game.start("nur");
  game.skip(); game.step();
  assert.ok(game.glow() < 0.01);
  assert.equal(game.caught(), 0);
});

test("FA-E-41: Schließt die nächste Szene mit `gleiten` an, schneidet die Kamera nach dem Überspringen gleich auf ihr Bild, und der Raum steht am Ziel", (t) => {
  const dim = { ...scene("schnitt", 1), look: { exposure: [[0, 1], [4, 0.5]] } } as Scene;
  const game = play(t, { hof: { mit: dim, danach: scene("gleiten", 4) }, cutscenes: { mit: steps, danach: [wait(9)] } });
  game.begin(run("mit"), run("danach"));
  game.wait(0.5);
  game.skip(); game.step();
  assert.deepEqual([game.shot().at, game.shot().exposure, game.glow(), game.caught()], [[4, 1.7, 7], 0.5, 1, 1]);
  assert.ok(game.most(1) < 1e-3);
});

test("FA-E-41: Steht die letzte Szene schon auf ihrem Schlussbild, steht nach dem Überspringen trotzdem sofort alles am Ziel", (t) => {
  const game = play(t, { hof: { schluss: { ...scene("schnitt", 1), back: "stay" } }, cutscenes: { schluss: [...steps, { type: "endGame" }] } });
  game.start("schluss");
  game.skip(); game.step();
  assert.deepEqual([game.runtime.state.ended, game.shot().at, game.glow(), game.caught()], [true, [1, 1.7, 7], 1, 1]);
});

test("FA-E-41: Klickt jemand nur den letzten Satz des Spiels weg, ist nichts übersprungen", (t) => {
  const game = play(t, { hof: { schluss: { ...scene("schnitt", 1), back: "stay" } }, cutscenes: { schluss: [flag("an"), say(), { type: "endGame" }] } });
  game.start("schluss");
  game.runtime.dispatch({ type: "skip", line: true });
  game.step();
  assert.ok(game.runtime.state.ended && game.glow() < 0.5, `${game.glow()}`);
  assert.equal(game.caught(), 0);
});

test("FA-E-41: Führt die übersprungene Sequenz durch eine Tür, steht alles sofort am Ziel, denn beide Räume sind zu sehen", (t) => {
  const edit: Parameters<typeof playScenes>[1]["edit"] = (hof, stube) => { Object.assign(hof, LAMP); Object.assign(stube, LAMP); withDoor(hof, stube); };
  const game = play(t, { hof: { fort: homeShot(t, { edit }) }, cutscenes: { fort: [...steps, go(STUBE, "angekommen")] }, edit });
  game.start("fort");
  const before = game.camera.position.clone();
  game.skip(); game.step();
  assert.ok(game.camera.position.distanceTo(before) < 0.25, "die Fahrt beginnt ohne Schnitt");
  assert.equal(game.travel.active, true, "die Türfahrt läuft");
  assert.deepEqual([game.glow(), game.caught()], [1, 1]);
});

test("FA-E-41: Auch eine Szene im Code zählt als eigenes Bild", (t) => {
  const { position, target, fov } = play(t).home;
  extras.scenes = [(ctx, desk) => createScene(ctx, desk, { cutscene: "ohne", beats: [{ go: (claim) => claim.cut({ position, target, fov }) }] })];
  t.after(() => { delete extras.scenes; });
  const game = play(t);
  game.start("ohne");
  assert.equal(game.camera.userData.shot, "ohne");
  const before = game.camera.position.clone();
  game.skip(); game.step();
  assert.ok(game.camera.position.distanceTo(before) < 0.01);
  assert.deepEqual([game.glow(), game.caught()], [1, 1]);
});

test("FA-E-41: Eine spätere Sequenz ohne eigenes Bild läuft weiter, auch wenn davor eine mit Bild übersprungen wurde", (t) => {
  const game = play(t, { hof: { mit: scene("schnitt", 1) }, cutscenes: { mit: steps, aus: [wait(1), { type: "clearFlag", flag: "an" }, wait(4)] } });
  game.start("mit");
  game.skip(); game.wait(1);
  game.start("aus");
  game.skip(); game.step();
  assert.ok(game.glow() > 0.9, `${game.glow()}`);
  assert.equal(game.caught(), 1);
});

test("FA-E-41: Nur der Beginn der anschließenden Szene schneidet, ihre weiteren Einstellungen gleiten wie sonst", (t) => {
  const next = scene("gleiten", 4), more = { ...next, shots: [...next.shots, { how: "gleiten", after: 1, path: [point(0, [2, 1.7, 7])] }] } as Scene;
  const game = play(t, { hof: { mit: scene("schnitt", 1), danach: more }, cutscenes: { mit: steps, danach: [wait(14)] } });
  game.begin(run("mit"), run("danach"));
  game.wait(0.5);
  game.skip(); game.step();
  const far = game.most(9);
  assert.ok(far > 1e-3 && far < 0.05, `${far} m in einem Bild`);
  assert.deepEqual(game.shot().at, [2, 1.7, 7]);
});

test("FA-E-41: „Bewegung verringern“: Auch ein Gespräch, das an die übersprungene Szene anschließt, zeigt sofort sein Bild", (t) => {
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  t.after(() => { delete (globalThis as { matchMedia?: unknown }).matchMedia; });
  const talk: Scene = { on: "dialog", shots: [{ how: "gleiten", sec: 6, path: [point(0, [4, 1.7, 7])] }] };
  const game = play(t, { hof: { mit: scene("schnitt", 1), rede: talk }, cutscenes: { mit: steps }, dialogs: { rede: { sentences: 2 } } });
  game.begin(run("mit"), { type: "startDialog", dialog: "rede" });
  game.wait(0.5);
  game.skip(); game.step();
  assert.deepEqual(game.shot().at, [4, 1.7, 7]);
});

test("FA-E-41: Auch wer sonst im Raum unterwegs ist, steht nach dem Überspringen sofort an seinem Platz", (t) => {
  const views = { "gespraech-x-vita": { position: [3, 1.6, 8], target: [6, 1.2, 3], fov: 30 } };
  const game = play(t, { views, hof: { mit: scene("schnitt", 1) }, cutscenes: { mit: [wait(1), flag("an"), { type: "walkTo", x: 1350, y: 700, character: PARTNER }] } });
  game.start("mit");
  const body = game.actors.view(`figur-${PARTNER}`, HOF)!, from = body.root.position.clone();
  game.skip(); game.step();
  const gone = body.root.position.distanceTo(from);
  assert.ok(gone > 0.6 && gone < 2.5, `${gone.toFixed(2)} m: So weit liefe sie sonst zu Fuß`);
  assert.ok(body.root.position.distanceTo(body.home!().position) < 1e-6);
});
