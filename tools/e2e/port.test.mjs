import assert from "node:assert/strict";
import test from "node:test";
import { BASE_PORT, PORT_RANGE, e2ePort } from "./port.mjs";

const inRange = (p) => Number.isInteger(p) && p >= BASE_PORT && p < BASE_PORT + PORT_RANGE;

test("EP-14: jeder Worktree bekommt einen stabilen eigenen E2E-Port im Bereich", () => {
  const names = ["raumteile", "inventar", "spielende", "kontextmenue", "raumwechsel", "sprechtext", "e2e-port"];
  const ports = names.map((n) => e2ePort(`C:/Users/x/worktrees/${n}`, {}));
  for (const p of ports) assert.ok(inRange(p), `Port ${p} liegt im Bereich`);
  assert.equal(new Set(ports).size, names.length, `verschiedene Ports: ${ports.join(", ")}`);
  assert.equal(e2ePort("C:/Users/x/worktrees/inventar", {}), ports[1], "derselbe Pfad, derselbe Port");
});

test("EP-14: Schreibweise des Pfads ändert den Port nicht", () => {
  assert.equal(e2ePort(String.raw`C:\Users\x\worktrees\inventar`, {}), e2ePort("c:/users/x/worktrees/inventar", {}));
});

test("EP-14: E2E_PORT geht vor, in der CI gilt sonst der feste Port", () => {
  assert.equal(e2ePort("/repo", { E2E_PORT: "6001", CI: "true" }), 6001);
  assert.equal(e2ePort("/repo", { CI: "true" }), BASE_PORT);
  assert.equal(e2ePort("/repo", { E2E_PORT: "" , CI: "true" }), BASE_PORT);
});

test("EP-14: ungültiges E2E_PORT meldet e2e.port_invalid", () => {
  for (const bad of ["abc", "80", "70000", "5180.5"])
    assert.throws(() => e2ePort("/repo", { E2E_PORT: bad }), /e2e\.port_invalid/, bad);
});
