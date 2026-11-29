// Tests der Ebenen eines Raums: Reihenfolge (FA-E-01) und Fehler, die der Validator meldet.
import test from "node:test";
import assert from "node:assert/strict";
import { roomLayerErrors, roomLayerOrder } from "./layers.ts";

const room = (layers) => ({ layers });
const F = "content/rooms/r/room.svg";

test("FA-E-01: Ebenen in der Reihenfolge Hintergrund, Hotspots, Mittelebenen nach Basislinie, Vordergrund", () => {
  const ids = ["layer-foreground", "layer-mid-b", "hotspots", "layer-mid-a", "layer-background"];
  const r = room({ "layer-mid-a": { baseline: 900 }, "layer-mid-b": { baseline: 700 } });
  assert.deepEqual(roomLayerErrors(ids, r, F), []);
  assert.deepEqual(roomLayerOrder(ids, r), ["layer-background", "hotspots", "layer-mid-b", "layer-mid-a", "layer-foreground"]);
});

test("FA-E-01: nur vorhandene Ebenen erscheinen, Hintergrund allein genügt", () => {
  assert.deepEqual(roomLayerOrder(["layer-background"], room(undefined)), ["layer-background"]);
  assert.deepEqual(roomLayerErrors(["layer-background"], room(undefined), F), []);
});

test("FA-E-01: fehlender Hintergrund meldet room.layer-missing", () => {
  assert.deepEqual(roomLayerErrors(["layer-foreground"], room(undefined), F).map((e) => e.code), ["room.layer-missing"]);
});

test("FA-E-01: unbekannte oder namenlose oberste Gruppe meldet room.unknown-layer", () => {
  const ids = ["layer-background", "deko", null];
  assert.deepEqual(roomLayerErrors(ids, room(undefined), F).map((e) => e.code), ["room.unknown-layer", "room.unknown-layer"]);
  assert.deepEqual(roomLayerOrder(ids, room(undefined)), ["layer-background"]);
});

test("FA-E-01: Mittelebene ohne Basislinie und Basislinie ohne Ebene melden room.layer-unmapped", () => {
  const errors = roomLayerErrors(["layer-background", "layer-mid-a"], room({ "layer-mid-x": { baseline: 1 } }), F);
  assert.deepEqual(errors.map((e) => e.message), [
    "„layer-mid-a“ hat keine Basislinie in room.json",
    "Basislinie für „layer-mid-x“, aber keine Gruppe im SVG",
  ]);
});
