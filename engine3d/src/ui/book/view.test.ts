// Mit Register steht das Buch woanders. Knöpfe und Bild rechnen mit demselben Platz (FA-G-03).
import assert from "node:assert/strict";
import test from "node:test";
import { Matrix4, Object3D, PerspectiveCamera, Vector3 } from "three/webgpu";
import { BOOK, coverStretch, joints, middle, TOP } from "./bend.ts";
import { AGAIN, CLOSE, closing, FIRST, OPEN, opening } from "./motion.ts";
import { cameraFor, FACING, placeOf, restMatrix, stand } from "./view.ts";

test("FA-G-03: Bund und Knöpfe liegen mit und ohne Register auf demselben Punkt", () => {
  for (const register of [false, true]) {
    const drawn = new Vector3(0, 0, 0).applyMatrix4(new Matrix4().compose(placeOf(register), FACING, new Vector3(1, 1, 1))), pressed = new Vector3(middle(1), TOP, 0).applyMatrix4(restMatrix(register));
    assert.ok(drawn.distanceTo(pressed) < 1e-9);
  }
});

test("FA-G-03: der Deckel bleibt beim Aufschlagen und Zuklappen ganz im Bild", () => {
  const camera = cameraFor(new PerspectiveCamera(), 16 / 9), book = new Object3D(), from = new Matrix4().compose(new Vector3(0, -0.3, -0.8), FACING, new Vector3(1, 1, 1)), p = new Vector3();
  for (const [name, run, end] of [["auf", (t: number) => opening(t, true), FIRST], ["wieder", (t: number) => opening(t, false), AGAIN], ["zu", (t: number) => closing(t, OPEN), CLOSE]] as const) for (let t = 0; t <= end; t += 1 / 120) {
    const { near, open } = run(t);
    if (near < 0.93) continue; // unterwegs kommt es von unten ins Bild
    stand(book, from, near, open, false);
    book.updateMatrixWorld(true);
    const { front, turn } = joints(open), wide = BOOK.wide * coverStretch(open);
    // Ecken des Deckels, gemessen wie im Modell vom Gelenk aus. Die Bühne rückt sie um `middle` und `TOP` zurecht (body.ts).
    for (const z of [-BOOK.long / 2, BOOK.long / 2]) for (const s of [0, wide]) {
      p.set(front.x + Math.cos(turn) * s - middle(open), front.y + Math.sin(turn) * s - TOP * open, z).applyMatrix4(book.matrixWorld).applyMatrix4(camera.projectionMatrix);
      assert.ok(Math.abs(p.x) < 0.99 && Math.abs(p.y) < 0.99, `${name} ${t.toFixed(2)} s, offen ${open.toFixed(2)}: ${p.x.toFixed(2)} ${p.y.toFixed(2)}`);
    }
  }
});
test("FA-G-03: aufgeschlagen steht das Buch genau dort, wo die Knöpfe es erwarten", () => {
  const book = new Object3D();
  stand(book, new Matrix4(), 1, 1, true);
  assert.ok(book.position.distanceTo(placeOf(true)) < 1e-9 && book.quaternion.angleTo(FACING) < 1e-6);
});
