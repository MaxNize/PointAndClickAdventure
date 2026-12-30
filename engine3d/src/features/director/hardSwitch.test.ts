// Nachbild beim harten Umschalten (FA-E-86): Steht die Kamera, während eine Sequenz große Raumteile ohne Blende tauscht, meldet die Regie der Bildkette einen Schnitt.
import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh } from "three";
import { flag, play } from "./scenes/testCatchUp.ts";
import { HOF, run, wait } from "./scenes/testScenes.ts";

const clear = (name: string) => ({ type: "clearFlag", flag: name });
type Box = { box: [number, number, number]; at: [number, number, number] };
/** Würfel mit dieser Kante 5 m vor der Kamera. Das Bild ist dort 5,4 m breit und 3,1 m hoch. */
const cube = (edge: number, x = 3, y = 1.5): Box => ({ box: [edge, edge, edge], at: [x, y, 4 - edge / 2] });
const LARGE = [cube(2)];
/** Eine Sequenz ohne eigenes Bild: Im ersten Schritt kommt das Teil aus `boxes`, im letzten geht es wieder. */
const build = (t: Parameters<typeof play>[0], { fadeMs, boxes = LARGE }: { fadeMs?: number; boxes?: Box[] } = {}) => {
  const game = play(t, {
    edit(hof) { Object.assign(hof, { signals: { frueher: { when: { flag: "an" }, drives: [{ do: "show", node: "part:glut", ...(fadeMs ? { fadeMs } : {}) }] } } }); },
    cutscenes: { umschalten: [wait(1), flag("an"), wait(1), clear("an")] },
  }), { camera, stage } = game, hof = stage.room(HOF), glut = new Group();
  // Der Hof hat kein eigenes Modell, das Teil kommt also hier dazu.
  for (const { box, at } of boxes) { const mesh = new Mesh(new BoxGeometry(...box)); mesh.position.set(...at); glut.add(mesh); }
  hof.group.add(glut); Object.assign(hof, { node: (name: string) => (name === "part:glut" ? glut : undefined) });
  /** Je Bild ein Zeichen: 1, wenn die Regie einen Schnitt meldet, und wie viele davon in ein Bild fielen, in dem das Teil kam oder ging */
  const cuts = (sec: number) => {
    let shown = stage.room(HOF).drives.shown.get("part:glut")!, told = 0, right = 0;
    game.wait(sec, () => { const now = stage.room(HOF).drives.shown.get("part:glut")!, cut = camera.userData.cut === true; told += Number(cut); right += Number(cut && now !== shown); shown = now; camera.userData.cut = false; });
    return [told, right];
  };
  cuts(0.1); // ein Bild vorher, sonst gibt es nichts zu vergleichen
  return { ...game, cuts, glut };
};

test("FA-E-86: Tauscht eine Sequenz ein großes Raumteil hart, meldet die Regie in genau diesen Bildern einen Schnitt, auch im letzten Schritt", (t) => {
  const game = build(t);
  game.begin(run("umschalten"));
  assert.deepEqual(game.cuts(4), [2, 2]);
});

test("FA-E-86: Blendet das Raumteil, bleibt es bei einem Bild ohne Schnitt", (t) => {
  const game = build(t, { fadeMs: 300 });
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

/** Wie oft die Sequenz mit diesen Kästen einen Schnitt meldet */
const told = (t: Parameters<typeof play>[0], boxes: Box[]) => { const game = build(t, { boxes }); game.begin(run("umschalten")); return game.cuts(4)[0]; };

test("FA-E-86: Ein kleines Teil meldet keinen Schnitt, viele kleine zusammen schon", (t) => {
  assert.equal(told(t, [cube(0.5)]), 0);
  const many = [1, 2, 3, 4, 5].flatMap((x) => [1, 2].map((y) => cube(0.5, x, y)));
  assert.equal(told(t, many), 2);
  // Zehnmal an derselben Stelle ist nicht mehr als einmal.
  assert.equal(told(t, many.map(() => cube(0.5))), 0);
});

test("FA-E-86: Ein großes Teil hinter der Kamera oder neben dem Bild meldet keinen Schnitt, rund um die Kamera schon", (t) => {
  assert.equal(told(t, [{ box: [4, 4, 1], at: [3, 1.9, 11] }]), 0);
  assert.equal(told(t, [cube(2, 9)]), 0);
  assert.equal(told(t, [{ box: [6, 4, 6], at: [3, 1.9, 9] }]), 2);
  // Ein Balken läuft oben links an der Kamera vorbei nach hinten. Im Bild ist nur ein Stück davon.
  assert.equal(told(t, [{ box: [0.05, 0.05, 8], at: [2.5, 2.6, 8] }]), 0);
});

test("FA-E-86: Was in einem Teil ausgeblendet bleibt, zählt nicht mit", (t) => {
  const game = build(t);
  for (const o of game.glut.children) o.visible = false;
  game.begin(run("umschalten"));
  assert.deepEqual(game.cuts(4), [0, 0]);
});
