// Werte des Spielstands für stufenlose Bewegungen (FA-E-67): Summe einer Waage, Station eines Zählers.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../content/load.ts";
import { gaugeNames, readGauge } from "./gauges.ts";

const content = emptyContentIndex();
content.counters.set("runde", { def: { schemaVersion: 1, id: "runde", stations: 3, arrived: [] }, file: "runde" });
content.scales.set("probe", { def: { schemaVersion: 1, id: "probe", target: 10, values: { sechs: 6, vier: 4 }, balanced: [], tooMuch: [] }, file: "probe" });
const read = (name, ...flags) => readGauge(content, { flags: new Set(flags), inventory: new Map() }, name);

test("FA-E-67: Der Wert einer Waage ist die Summe darauf, der eines Zählers seine Station", () => {
  assert.deepEqual([read("scale.probe"), read("scale.probe", "scale.probe.on.sechs"), read("scale.probe", "scale.probe.on.sechs", "scale.probe.on.vier")], [0, 6, 10]);
  assert.deepEqual([read("counter.runde"), read("counter.runde", "counter.runde.1", "counter.runde.2")], [0, 2]);
});

test("FA-E-67: Unbekannte Arten und Kennungen haben keinen Wert", () => {
  for (const name of ["scale.prob", "counter.probe", "clock.probe", "constructor.probe", "probe", "scale.", ""]) assert.equal(read(name), undefined, name);
  assert.deepEqual(gaugeNames(content), ["counter.runde", "scale.probe"]);
});
