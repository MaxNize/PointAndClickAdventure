// Tests der reinen Logik der Drehpunkte (FA-DEV-10): Entwurf setzen, in character.json übernehmen.
import test from "node:test";
import assert from "node:assert/strict";
import { applyPivots, draftSize, setPivot } from "./pivotEdit.ts";

const raw = () => ({
  schemaVersion: 1,
  id: "figur-a",
  pivots: { side: { kopf: [100, 115], bein: [88, 267] }, front: { kopf: [100, 115] }, back: {} },
  name: "Figur A",
});

test("FA-DEV-10: setPivot legt den Drehpunkt je Ansicht und Teil ab, der alte Entwurf bleibt", () => {
  const a = setPivot({}, "side", "kopf", [104, 110]);
  const b = setPivot(a, "side", "bein", [90, 260]);
  assert.deepEqual(a, { side: { kopf: [104, 110] } });
  assert.deepEqual(b, { side: { kopf: [104, 110], bein: [90, 260] } });
  assert.equal(draftSize(b), 2);
  assert.equal(draftSize({}), 0);
});

test("FA-DEV-10: applyPivots ersetzt nur die geänderten Drehpunkte, Schlüsselreihenfolge bleibt", () => {
  const input = raw();
  const next = applyPivots(input, { side: { kopf: [104, 110] }, back: { arm: [1, 2] } });
  assert.deepEqual(Object.keys(next), ["schemaVersion", "id", "pivots", "name"]);
  assert.deepEqual(Object.keys(next.pivots), ["side", "front", "back"]);
  assert.deepEqual(Object.keys(next.pivots.side), ["kopf", "bein"]);
  assert.deepEqual(next.pivots.side, { kopf: [104, 110], bein: [88, 267] });
  assert.deepEqual(next.pivots.front, { kopf: [100, 115] });
  assert.deepEqual(next.pivots.back, { arm: [1, 2] });
  assert.deepEqual(input.pivots.side.kopf, [100, 115], "Eingabe bleibt unverändert");
});

test("FA-DEV-10: applyPivots ohne pivots meldet dev.character-invalid", () => {
  assert.throws(() => applyPivots({ id: "a" }, {}), (e) => e.code === "dev.character-invalid");
  assert.throws(() => applyPivots(null, {}), (e) => e.code === "dev.character-invalid");
});
