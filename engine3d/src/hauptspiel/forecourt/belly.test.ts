// Schein unter dem Bauch des Gefährts: Er trifft die Planken und sonst nichts.
import assert from "node:assert/strict";
import test from "node:test";
import { CABIN, HALF, hull, LEGS } from "../../../assets-src/gefaehrt/masse.ts";
import { createBelly, shineAt, UNDER } from "./belly.ts";

test("FA-E-40: Der Schein vom Boden erfasst den ganzen Bauch, aber weder Kabine noch Füße des Gefährts", () => {
  for (let z = -HALF; z <= HALF; z += 0.1) for (let u = -1; u <= 0; u += 0.1) {
    const [x, y] = hull(z, u, 1);
    assert.ok(Math.abs(z) < UNDER.long.none && x < UNDER.wide.full && y < UNDER.high.full, `${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`);
  }
  assert.ok(CABIN.base > UNDER.high.none);
  for (const [name, { x }] of Object.entries(LEGS)) assert.ok(Math.abs(x) > UNDER.wide.none, name);
});

test("FA-E-40: Kniet das Gefährt, ist der Schein aus: Das Bild, in dem man spielt, bleibt, wie es war", () => {
  const { shine, follow } = createBelly(), at = (kneeling: number, share = 1) => { follow({ kneeling, body: { x: 0, z: 0, ground: 0 } }, share); return shine.value; };
  assert.deepEqual([at(0), at(1), at(0, 0)], [4, 0, 0]);
  for (let k = 0; k < 1; k += 0.01) assert.ok(shineAt(k) >= shineAt(k + 0.01) && shineAt(k) - shineAt(k + 0.01) < 0.12, `springt bei ${k.toFixed(2)}`);
});
