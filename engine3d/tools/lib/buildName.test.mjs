import assert from "node:assert/strict";
import test from "node:test";
import { buildName, gitIn } from "./buildName.mjs";
import { ROOT } from "./alias.mjs";

test("FA-E-56: Der Codestand im Spielstand nennt nur den Commit und ob etwas geändert ist", () => {
  const git = (changed) => ([command]) => (command === "status" ? changed : "d377c6ad\n");
  assert.equal(buildName(git("")), "d377c6ad");
  assert.equal(buildName(git(" M engine3d/src/main.tsx\n")), "d377c6ad+");
  assert.equal(buildName(() => { throw new Error("kein git"); }), "unbekannt");
  assert.match(buildName(gitIn(ROOT)), /^([0-9a-f]{8}\+?|unbekannt)$/);
});
