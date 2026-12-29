import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { composeRooms } from "../world/room3d.ts";
import type { Room3D } from "../world/schema.ts";
import { createWorldStates } from "./worldStates.ts";

const real = [...composeRooms(readWorld(ROOT).files).rooms].map(([id, { room }]) => ({ room, def: JSON.parse(fs.readFileSync(`${ROOT}content3d/rooms/${id}/room.json`, "utf8")) as Room }));

test("FA-E-38: Presse: Zustände kommen aus room.json, Phasen und Wechsel aus world3d", () => {
  const w = createWorldStates(real), nodes = ["pivot:stempel", "part:zahnrad-geoelt", "part:presse-steht"], y = (state: string, seconds = 0) => w.evaluate("siegelpresse", state, seconds).offsets.get("pivot:stempel")!;
  assert.deepEqual(w.list("siegelpresse", nodes), ["start", "presse-repariert"]);
  assert.deepEqual(w.list("siegelpresse", ["pivot:fremd"]), ["start"]);
  assert.ok(Math.abs(y("presse-repariert@presse:0.28").y + 0.36) < 1e-9 && y("start").y === 0);
  assert.ok(Math.abs(y("presse-repariert", 0.448).y + 0.36) < 1e-9, "ohne Anteil zählt die Zeit");
  assert.ok(y("start>presse-repariert", 0.1).rz > 0.09 && Math.abs(y("start>presse-repariert", 5).rz) < 1e-3, "Wechsel läuft an und federt gerade");
  assert.equal(w.evaluate("siegelpresse", "start", 0).shown.get("part:zahnrad-geoelt"), 0);
});

/** Kleiner Raum mit zwei Phasen, Signal, Gegenstand und zwei Flags. */
const room = {
  id: "r", assets: [{ id: "a" }, { id: "b" }], hotspots: {}, lights: {}, emitters: {}, cameras: {}, sounds: {}, changes: {}, covers: {}, liquids: {}, timings: {},
  phases: { schnell: { part: "p", rpm: 60, upSec: 1, downSec: 1 }, immer: { rpm: 30, upSec: 0, downSec: 0 } },
  motions: { m: { type: "spin", node: "pivot:m", rpm: 60, phase: "schnell" }, n: { type: "spin", node: "pivot:n", rpm: 30, phase: "immer" } },
  parts: { p: { drives: [{ do: "show", node: "part:p" }] } }, signals: { s: { when: { hasItem: "rad" }, drives: [{ do: "glow", node: "part:s", on: 1, off: 0, ms: 0 }] } },
} as unknown as Room3D;
const def = { parts: { p: { visibleIf: { all: [{ flag: "x.an" }, { not: { flag: "x.kaputt" } }] } } } } as unknown as Room;

test("FA-E-47: Jedes Flag einer Mindestzahl ist ein Zustand, mit genug davon ist sie erfüllt", () => {
  const of = ["x.eins", "x.zwei", "x.drei"].map((flag) => ({ flag })), w = createWorldStates([{ room, def: { parts: { p: { visibleIf: { atLeast: { count: 2, of } } } } } as unknown as Room }]);
  assert.deepEqual(w.list("a", ["pivot:m"]), ["start", "eins", "zwei", "drei"]);
  assert.deepEqual(["eins", "eins+drei"].map((state) => w.evaluate("a", state, 1).shown.get("part:p")), [0, 1]);
});

test("FA-E-38: allgemein: mehrere Flags, Gegenstände, mehrere Phasen, verständliche Fehler", () => {
  const w = createWorldStates([{ room, def }]);
  assert.deepEqual(w.list("a", ["pivot:m"]), ["start", "an", "kaputt"]);
  assert.deepEqual(w.list("a", ["part:s"]), ["start", "rad"]);
  assert.equal(w.evaluate("a", "rad", 1).glow.get("part:s"), 1);
  assert.equal(w.evaluate("a", "an+kaputt", 1).shown.get("part:p"), 0);
  assert.ok(Math.abs(w.evaluate("a", "x.an@schnell:0.25", 0).offsets.get("pivot:m")!.rz - Math.PI / 2) < 1e-9);
  assert.throws(() => w.evaluate("a", "an@0.25", 0), /schnell, immer/);
  assert.throws(() => w.evaluate("a", "kaputtt", 0), /start, an, kaputt, rad/);
  assert.throws(() => w.evaluate("a", "an@1.4", 0), /0 bis 1/);
  assert.throws(() => w.evaluate("start", "an", 0), /Asset-Liste/);
  assert.throws(() => w.evaluate("a", "start>an@0.2", 0), /nicht beides/);
});
