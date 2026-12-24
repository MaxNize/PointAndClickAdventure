import assert from "node:assert/strict";
import test from "node:test";
import { functionTimes } from "./profile.mjs";

const node = (id, functionName, children = []) => ({ id, callFrame: { functionName }, children });

test("FA-E-38: Zeit je Funktion mit Aufgerufenem, Rekursion zählt einmal, Leerlauf nicht", () => {
  const { times, busy } = functionTimes({
    nodes: [node(1, "(root)", [2, 5]), node(2, "render", [3]), node(3, "project", [4]), node(4, "project"), node(5, "(idle)")],
    samples: [2, 3, 4, 5], timeDeltas: [1000, 2000, 3000, 9000],
  });
  assert.equal(busy, 6);
  assert.deepEqual(times.get("project"), { total: 5, self: 5 });
  assert.deepEqual(times.get("render"), { total: 6, self: 1 });
});
