// Nachbild beim harten Umschalten (FA-E-86): Steht die Kamera, während eine Sequenz Raumteile ohne Blende tauscht, meldet die Regie der Bildkette einen Schnitt.
import assert from "node:assert/strict";
import test from "node:test";
import { flag, play } from "./scenes/testCatchUp.ts";
import { HOF, run, wait } from "./scenes/testScenes.ts";

const clear = (name: string) => ({ type: "clearFlag", flag: name });
/** Eine Sequenz ohne eigenes Bild: Im ersten Schritt kommt das Teil, im letzten geht es wieder. */
const build = (t: Parameters<typeof play>[0], fadeMs?: number) => {
  const game = play(t, {
    edit(hof) { Object.assign(hof, { signals: { frueher: { when: { flag: "an" }, drives: [{ do: "show", node: "part:glut", ...(fadeMs ? { fadeMs } : {}) }] } } }); },
    cutscenes: { umschalten: [wait(1), flag("an"), wait(1), clear("an")] },
  }), { camera, stage } = game;
  /** Je Bild ein Zeichen: 1, wenn die Regie einen Schnitt meldet, und wie viele davon in ein Bild fielen, in dem das Teil kam oder ging */
  const cuts = (sec: number) => {
    let shown = stage.room(HOF).drives.shown.get("part:glut")!, told = 0, right = 0;
    game.wait(sec, () => { const now = stage.room(HOF).drives.shown.get("part:glut")!, cut = camera.userData.cut === true; told += Number(cut); right += Number(cut && now !== shown); shown = now; camera.userData.cut = false; });
    return [told, right];
  };
  cuts(0.1); // ein Bild vorher, sonst gibt es nichts zu vergleichen
  return { ...game, cuts };
};

test("FA-E-86: Tauscht eine Sequenz ein Raumteil hart, meldet die Regie in genau diesen Bildern einen Schnitt, auch im letzten Schritt", (t) => {
  const game = build(t);
  game.begin(run("umschalten"));
  assert.deepEqual(game.cuts(4), [2, 2]);
});

test("FA-E-86: Blendet das Raumteil, bleibt es bei einem Bild ohne Schnitt", (t) => {
  const game = build(t, 300);
  game.begin(run("umschalten"));
  assert.deepEqual(game.cuts(4), [0, 0]);
});

test("FA-E-86: Außerhalb einer Sequenz meldet hartes Umschalten keinen Schnitt", (t) => {
  const game = build(t);
  game.begin(flag("an"));
  assert.deepEqual(game.cuts(1), [0, 0]);
  assert.equal(game.stage.room(HOF).drives.shown.get("part:glut"), 1);
});

test("FA-E-86: Übersprungen meldet die Sequenz ihren Schnitt sofort", (t) => {
  const game = build(t);
  game.begin(run("umschalten"));
  assert.deepEqual(game.cuts(1.5), [1, 1]);
  game.skip();
  assert.equal(game.cuts(0.5)[0], 1);
});
