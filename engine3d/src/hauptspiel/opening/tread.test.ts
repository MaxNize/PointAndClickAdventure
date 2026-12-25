// Tritte des Gefährts: Jeder Fuß meldet sich genau einmal, wenn er aufsetzt.
import assert from "node:assert/strict";
import test from "node:test";
import { Object3D } from "three/webgpu";
import { createTread } from "./tread.ts";

test("FA-E-40: Ein Fuß des Gefährts klingt einmal je Tritt, nach einem Sprung erst beim nächsten", () => {
  const soles = new Map(["l1", "r2"].map((leg) => [`anchor:gefaehrt-${leg}-sohle`, new Object3D()])), [front, middle] = [...soles.values()] as [Object3D, Object3D], heard: unknown[] = [];
  const tread = createTread({ node: (name) => soles.get(name) }, (at, first) => heard.push([at.x, first])), move = (sole: Object3D, ...heights: number[]) => { for (const y of heights) { sole.position.y = y; tread.update(); } };
  front.position.x = 1; middle.position.x = 2;
  move(front, 0, 0.03, 0);
  assert.deepEqual(heard, [], "kaum gehoben ist kein Tritt");
  move(front, 0.2, 0.03, 0, 0); move(middle, 0.2, 0);
  assert.deepEqual(heard, [[1, true], [2, false]]);
  move(front, 0.2); tread.reset(); move(front, 0);
  assert.equal(heard.length, 2);
  move(front, 0.2, 0);
  assert.equal(heard.length, 3);
});
