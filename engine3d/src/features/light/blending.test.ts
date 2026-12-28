import assert from "node:assert/strict";
import test from "node:test";
import { createBlending } from "./blending.ts";

const room = (visible: boolean, fading: boolean) => ({ group: { visible }, drives: { fading } });

test("FA-E-33: Blendendes Licht zählt nur in Räumen, die zu sehen sind", () => {
  const hidden = room(false, true), seen = room(true, false), blending = createBlending(() => [hidden, seen]);
  assert.equal(blending(), false);
  seen.drives.fading = true;
  assert.equal(blending(), true);
});

test("FA-E-33: Nach dem Ende der Blende gilt sie noch genau 8 Bilder, und eine neue beginnt von vorn", () => {
  const lamp = room(true, true), blending = createBlending(() => [lamp]), after = () => { lamp.drives.fading = false; return Array.from({ length: 12 }, blending).filter(Boolean).length; };
  for (let i = 0; i < 20; i++) assert.equal(blending(), true);
  assert.equal(after(), 8);
  lamp.drives.fading = true; blending();
  assert.equal(after(), 8);
});
