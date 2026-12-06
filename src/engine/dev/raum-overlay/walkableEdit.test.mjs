// Tests der reinen Logik des Raum-Overlays (FA-DEV-10): Punkt verschieben, Fläche in room.json übernehmen.
import test from "node:test";
import assert from "node:assert/strict";
import { applyWalkable, movePoint, rings, snap } from "./walkableEdit.ts";

const outer = [[100, 700], [1820, 700], [1820, 1060], [100, 1060]];
const hole = [[500, 800], [600, 800], [600, 900]];

test("FA-DEV-10: Punkt in outer verschieben ändert nur diesen Punkt", () => {
  const w = { outer };
  const next = movePoint(w, { ring: 0, index: 0 }, [60, 660]);
  assert.deepEqual(next.outer, [[60, 660], ...outer.slice(1)]);
  assert.equal("holes" in next, false);
  assert.deepEqual(w.outer[0], [100, 700], "alte Fläche bleibt unverändert");
});

test("FA-DEV-10: Punkt in einem Loch verschieben", () => {
  const next = movePoint({ outer, holes: [hole] }, { ring: 1, index: 2 }, [610, 910]);
  assert.deepEqual(next.outer, outer);
  assert.deepEqual(next.holes, [[[500, 800], [600, 800], [610, 910]]]);
  assert.equal(rings(next).length, 2);
});

test("FA-DEV-10: Koordinaten werden auf ganze viewBox-Einheiten gerundet", () => {
  assert.deepEqual(snap(59.6, 660.4), [60, 660]);
});

test("FA-DEV-10: applyWalkable ersetzt nur die Fläche, Schlüsselreihenfolge bleibt", () => {
  const raw = { schemaVersion: 1, id: "a", walkable: { outer, holes: [hole] }, depth: { far: 1 } };
  const next = applyWalkable(raw, { outer: [[1, 2], ...outer.slice(1)], holes: [hole] });
  assert.deepEqual(Object.keys(next), ["schemaVersion", "id", "walkable", "depth"]);
  assert.deepEqual(Object.keys(next.walkable), ["outer", "holes"]);
  assert.deepEqual(next.walkable.outer[0], [1, 2]);
  assert.deepEqual(next.depth, { far: 1 });
  assert.deepEqual(raw.walkable.outer[0], [100, 700], "Eingabe bleibt unverändert");
});

test("FA-DEV-10: applyWalkable ohne walkable meldet dev.room-invalid", () => {
  assert.throws(() => applyWalkable({ id: "a" }, { outer }), (e) => e.code === "dev.room-invalid");
  assert.throws(() => applyWalkable([], { outer }), (e) => e.code === "dev.room-invalid");
});
