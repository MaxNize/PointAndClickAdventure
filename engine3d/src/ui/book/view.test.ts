// Mit Register steht das Buch woanders. Knöpfe und Bild rechnen mit demselben Platz (FA-G-03).
import assert from "node:assert/strict";
import test from "node:test";
import { Matrix4, Vector3 } from "three/webgpu";
import { middle, TOP } from "./bend.ts";
import { FACING, placeOf, restMatrix } from "./view.ts";

test("FA-G-03: Bund und Knöpfe liegen mit und ohne Register auf demselben Punkt", () => {
  for (const register of [false, true]) {
    const drawn = new Vector3(0, 0, 0).applyMatrix4(new Matrix4().compose(placeOf(register), FACING, new Vector3(1, 1, 1))), pressed = new Vector3(middle(1), TOP, 0).applyMatrix4(restMatrix(register));
    assert.ok(drawn.distanceTo(pressed) < 1e-9);
  }
});
