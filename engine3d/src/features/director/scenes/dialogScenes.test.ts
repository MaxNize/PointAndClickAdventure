// Szenen und Gespräche mit eigenen Ansichten (`gespraech-*`): Die Kamera springt und ruckt an keinem Übergang (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { Scene } from "../../../world/sceneSchema.ts";
import { LIMITS, type Pose } from "./calm.ts";
import { calmOfFrames, PARTNER, playScenes, point, run, wait } from "./testScenes.ts";

const VIEWS: Record<string, { position: number[]; target: number[]; fov: number }> = {
  [`gespraech-rede-${PARTNER}`]: { position: [4.4, 1.6, 5.8], target: [5.6, 1.5, 2.8], fov: 26 },
  "gespraech-rede-player": { position: [6.2, 1.6, 5.4], target: [4.5, 1.5, 3.5], fov: 26 },
};
const NEAR = point(0, [4.6, 1.6, 7.4], [6, 1.2, 1]), LINES = [PARTNER, "player", PARTNER, "player"];
const talk = { type: "startDialog", dialog: "rede" };
const inTalk: Scene = { on: "dialog", shots: [{ path: [NEAR] }] }, cutscene: Scene = { on: "cutscene", shots: [{ path: [NEAR] }] };
const gap = (a: Pose, b: Pose) => Math.hypot(...a.position.map((v, i) => v - b.position[i]!), ...a.target.map((v, i) => v - b.target[i]!));
const calmly = (poses: readonly Pose[], where = "") => { const calm = calmOfFrames(poses); for (const key of ["pull", "pan", "tilt", "twist"] as const) assert.ok(calm[key] <= LIMITS[key], `${where} ${key} ${calm[key].toFixed(2)}`); };
type Game = ReturnType<typeof playScenes>;
const film = (game: Game, poses: Pose[] = [game.pose()]) => ({ poses, roll: (sec: number) => game.wait(sec, () => poses.push(game.pose())) });

test("FA-E-41: ein Gespräch mit Szene und eigenen Ansichten beginnt beim letzten Bild, Sprecherwechsel und Schluss mitten im Gleiten bleiben ruhig", (t) => {
  for (const pace of [0.2, 0.5, 0.9, 2]) {
    const game = playScenes(t, { views: VIEWS, hof: { rede: inTalk }, dialogs: { rede: { speakers: LINES } } });
    game.wait(2);
    const home = game.shot(), { poses, roll } = film(game);
    game.begin(talk);
    roll(1 / 60);
    assert.ok(gap(poses[0]!, poses[1]!) < 0.01, `Sprung im ersten Bild: ${gap(poses[0]!, poses[1]!).toFixed(2)}`);
    LINES.forEach(() => { roll(pace); game.skip(); });
    assert.equal(game.runtime.state.dialog, undefined);
    roll(9);
    assert.deepEqual(game.shot(), home);
    calmly(poses, `Klick alle ${pace} s:`);
  }
});

test("FA-E-41: ein Gespräch ohne Szene schneidet weiter auf jeden Sprecher", (t) => {
  const game = playScenes(t, { views: VIEWS, dialogs: { rede: { speakers: LINES } } });
  game.wait(2);
  const home = game.shot(), off: number[] = [];
  game.begin(talk);
  for (const speaker of LINES) {
    const { position } = VIEWS[`gespraech-rede-${speaker}`]!;
    for (const sec of [1 / 60, 1.4]) { game.wait(sec); off.push(+Math.hypot(...game.pose().position.map((v, i) => v - position[i]!)).toFixed(3)); }
    assert.equal(game.shot().owner, "dialog");
    game.skip();
  }
  assert.deepEqual(off, [0.226, 0.016, 0.179, 0.013, 0.226, 0.016, 0.179, 0.013], "Schnitt, dann das Nachgleiten");
  game.step();
  assert.deepEqual(game.shot(), home);
});

test("FA-E-37: bei der Auswahl steht das Gegenüber mit im Bild, die Kamera dreht sich dafür an ihrem Ort", (t) => {
  const own = VIEWS["gespraech-rede-player"]!, away = { ...VIEWS, "gespraech-rede-player": { ...own, target: [3.2, 1.5, 4.2] } };
  const game = playScenes(t, { views: away, dialogs: { rede: { speakers: [PARTNER], options: [{ id: "gut", text: "Gut.", end: true }] } } });
  game.wait(1);
  game.begin(talk);
  game.wait(0.5);
  game.skip();
  game.wait(3);
  assert.equal(game.runtime.state.dialog?.options.length, 1);
  const { position, target } = game.pose(), { root } = game.actors.view(`figur-${PARTNER}`)!, [px, pz] = game.stage.active.frame.toPlan(root.position).map((v) => v / 200) as [number, number];
  const angle = (x: number, z: number) => (Math.atan2(x - position[0]!, position[2]! - z) * 180) / Math.PI;
  assert.ok(Math.hypot(...position.map((v, i) => v - own.position[i]!)) < 0.01, "sie bleibt an ihrem Ort");
  assert.ok(Math.abs(angle(px, pz) - angle(target[0]!, target[2]!)) < 20, "das Gegenüber fehlt");
  assert.ok(Math.abs(angle(3.2, 4.2) - angle(target[0]!, target[2]!)) > 5, "die Kamera blieb stehen, der Test prüft nichts");
});

test("FA-E-41: hat ein Gespräch eine Szene, führt nur sie die Kamera, auch nachdem sie mit einem Fehler endet", (t) => {
  const { error } = console;
  console.error = () => {};
  t.after(() => { console.error = error; });
  const game = playScenes(t, { views: VIEWS, hof: { rede: { on: "dialog", shots: [{ path: [NEAR] }, { after: 1, path: "gibt-es-nicht" }] } }, dialogs: { rede: { speakers: LINES } } }), owners = new Set<string | undefined>();
  game.begin(talk);
  game.wait(5, () => owners.add(game.shot().owner));
  assert.ok(game.runtime.state.dialog);
  assert.deepEqual([...owners], ["szene", undefined]);
});

test("FA-E-41: auch mit Szene wendet sich die Spielfigur bei der Auswahl der Partnerin zu", (t) => {
  const game = playScenes(t, { views: VIEWS, hof: { rede: inTalk }, dialogs: { rede: { speakers: [PARTNER], options: [{ id: "gut", text: "Gut.", end: true }] } } }), { root } = game.actors.view(PLAYER)!, own = game.actors.view(PLAYER)!, seen: number[] = [];
  const { lookAt } = own;
  own.lookAt = (at) => { if (at) seen.push(at.distanceTo(root.position)); lookAt(at); };
  game.wait(1);
  game.begin(talk);
  game.wait(0.5);
  seen.length = 0; // den Blick beim Satz selbst macht actors.ts
  game.skip();
  game.wait(0.5);
  assert.equal(game.runtime.state.dialog?.options.length, 1);
  assert.ok(seen.length > 0, "kein Blick zur Partnerin");
});

test("FA-E-41: eine Szene in einem Gespräch wächst über dessen Ansicht, die noch nachgleitet, und fährt ruhig dorthin zurück", (t) => {
  for (const [after, sec] of [[0.4, 1.5], [1.3, 6]] as const) {
    const game = playScenes(t, { views: VIEWS, hof: { fahrt: cutscene }, cutscenes: { fahrt: [wait(sec)] }, dialogs: { rede: { speakers: [PARTNER], effects: [run("fahrt"), { type: "say", text: "Ach so.", speaker: PARTNER }] } } });
    game.wait(2);
    game.begin(talk);
    game.wait(after);
    assert.equal(game.shot().owner, "dialog");
    game.skip();
    const { poses, roll } = film(game);
    roll(sec + 1.2);
    assert.ok(game.runtime.state.speech, "der nächste Satz beginnt, während die Kamera zurückfährt");
    calmly(poses, `nach ${after} s:`);
  }
});

test("FA-E-41: beginnt die nächste Szene, während die Kamera noch zur Ansicht des Gesprächs zurückfährt, läuft diese Fahrt ruhig aus", (t) => {
  const effects = [run("fahrt"), { type: "say", text: "Ach so.", speaker: PARTNER }, run("fahrt")];
  const game = playScenes(t, { views: VIEWS, hof: { fahrt: cutscene }, cutscenes: { fahrt: [wait(5)] }, dialogs: { rede: { speakers: [PARTNER], effects } } });
  game.wait(2);
  game.begin(talk);
  game.wait(1.4);
  game.skip();
  const { poses, roll } = film(game);
  roll(6);
  assert.equal(game.shot().owner, "dialog");
  roll(5);
  assert.equal(game.shot().owner, "szene");
  calmly(poses);
});

test("FA-E-41: nach einer Szene beginnt ein Gespräch ohne Szene: Die Rückfahrt zu dessen Ansicht bleibt ruhig", (t) => {
  const far = { ...VIEWS, [`gespraech-rede-${PARTNER}`]: { position: [5.4, 1.6, 5.6], target: [5, 1.5, 2.9], fov: 26 } };
  const game = playScenes(t, { views: far, hof: { fahrt: cutscene }, cutscenes: { fahrt: [wait(7)] }, dialogs: { rede: { speakers: Array<string>(5).fill(PARTNER) } } });
  game.wait(2);
  game.begin(run("fahrt"), talk);
  const { poses, roll } = film(game);
  roll(13);
  assert.equal(game.shot().owner, "dialog");
  calmly(poses);
});
