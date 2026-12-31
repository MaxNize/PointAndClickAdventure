import assert from "node:assert/strict";
import test from "node:test";
import { COLUMNS, GRADES, isShown, PRESET } from "./rows.ts";

const labels = (built: readonly string[]) => COLUMNS.flat().flatMap((g) => g.rows).filter((r) => isShown(r, built)).map((r) => r.label);

test("FA-E-43: „Figurenmodelle“ steht im Menü, sobald eine Figur beide Fassungen hat", () => {
  const row = COLUMNS.flat().flatMap((g) => g.rows).find((r) => r.key === "models")!, without = labels(["lio", "vita"]);
  assert.deepEqual([row.label, row.choices], ["Figurenmodelle", [["hoch", "Hoch"], ["ultra", "Ultra"]]]);
  assert.ok(!without.includes("Figurenmodelle"));
  assert.deepEqual(labels(["lio", "vita", "vita-fein"]).filter((l) => !without.includes(l)), ["Figurenmodelle"]);
});

test("FA-E-98: Stufen heißen überall gleich und stehen in fester Reihenfolge, sonst gibt es nur Aus und An", () => {
  const order: string[] = Object.values(GRADES), stages = new Set(["preset", "shadows", "models", "indirect", "godrays", "bloom", "ssr", "floor", "surface"]);
  assert.deepEqual(order, ["Aus", "Niedrig", "Mittel", "Hoch", "Ultra", "Maximum"]);
  for (const row of [PRESET, ...COLUMNS.flat().flatMap((g) => g.rows)]) {
    const names = row.choices.map(([, name]) => name).filter((n) => n !== "Eigene");
    if (stages.has(row.key)) assert.deepEqual(names, order.filter((n) => names.includes(n)), row.label);
    else if (typeof row.choices[0]![0] === "boolean") assert.deepEqual(names, ["Aus", "An"], row.label);
  }
});
