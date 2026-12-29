import assert from "node:assert/strict";
import test from "node:test";
import { blends } from "./blending.ts";

const room = (visible: boolean, fading: boolean) => ({ group: { visible }, drives: { fading } });

test("FA-E-33: Blendendes Licht zählt nur in Räumen, die zu sehen sind", () => {
  assert.deepEqual([[], [room(false, true), room(true, false)], [room(true, false), room(true, true)]].map(blends), [false, false, true]);
});
