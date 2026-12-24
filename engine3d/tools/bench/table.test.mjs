import assert from "node:assert/strict";
import test from "node:test";
import { cell, table } from "./table.mjs";

const s = (v) => ({ median: v, mean: v, p5: v - 1, p95: v + 1, n: 3 });
const run = (interval, passes) => ({ interval: s(interval), cpu: s(2), gpu: s(9), passes, drawCalls: 250, triangles: 450000 });

test("FA-E-38: Zelle nennt Median und Spanne der Läufe, ein gestörter Lauf verschiebt sie nicht", () => {
  assert.equal(cell([10, 11, 40]), "11,0 (10,0–40,0)");
  assert.equal(cell([10, 20]), "15,0 (10,0–20,0)");
  assert.equal(cell([NaN]), "–");
});

test("FA-E-38: Tabelle führt jeden Pass auf, fehlende Pässe und Läufe sind sichtbar", () => {
  const out = table([{ name: "a", runs: [run(20, { Hauptpass: s(8) })] }, { name: "b", runs: [run(10, { Leuchten: s(1) })] }, { name: "c", runs: [] }]);
  assert.match(out, /\| Hauptpass \| Leuchten \|/);
  assert.match(out, /\| a \| 20,0 .*\| 50 \|.*\| 8,00 \| – \|/);
  assert.match(out, /\| c \| fehlgeschlagen/);
});
