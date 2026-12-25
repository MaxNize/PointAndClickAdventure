import assert from "node:assert/strict";
import test from "node:test";
import { COLUMNS, isShown } from "./rows.ts";

const labels = (built: readonly string[]) => COLUMNS.flat().flatMap((g) => g.rows).filter((r) => isShown(r, built)).map((r) => r.label);

test("FA-E-43: „Figurenmodelle“ steht im Menü, sobald eine Figur beide Fassungen hat, und sagt, ab wann die Wahl gilt", () => {
  const row = COLUMNS.flat().flatMap((g) => g.rows).find((r) => r.key === "models")!, without = labels(["lio", "vita"]);
  assert.deepEqual([row.label, row.hint, row.choices], ["Figurenmodelle", "ab dem nächsten Start", [["normal", "Normal"], ["fein", "Fein"]]]);
  assert.ok(!without.includes("Figurenmodelle"));
  assert.deepEqual(labels(["lio", "vita", "vita-fein"]).filter((l) => !without.includes(l)), ["Figurenmodelle"]);
});
