// Ruheplatz einer Figur (FA-E-51): Der Kern sagt, wer gerade auf welchem sitzt. Die Maße kennt nur die 3D-Fassung.
import test from "node:test";
import assert from "node:assert/strict";
import { room as roomSchema } from "../schema/room.ts";
import { initialState } from "../state/conditions.ts";
import { placementOf, restOf } from "./placement.ts";

const SEAT = { character: "gast", x: 100, y: 200, facing: "back", walkTo: { x: 300, y: 300 }, verbs: { look: [] } };
const roomOf = (...characters) => roomNamed("r", ...characters);
const roomNamed = (id, ...characters) => roomSchema.parse({
  schemaVersion: 1, id, name: "Raum", walkable: { outer: [[0, 0], [1000, 0], [1000, 500], [0, 500]] },
  depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } }, spawns: { start: { x: 300, y: 300, facing: "front" } }, characters,
});
const stateWith = (flags = [], pose) => ({ ...initialState(), room: "r", flags: new Set(flags), figures: new Map(pose ? [["figur-gast", { path: [], ...pose }]] : []) });

test("FA-E-51: `rest` ist freiwillig, ein Platz ohne bleibt genau, wie er war", () => {
  const plain = roomOf(SEAT);
  assert.deepEqual(plain.characters, [SEAT], "nichts kommt dazu");
  assert.equal(restOf(plain, "gast", initialState()), undefined);
  assert.equal(restOf(roomOf({ ...SEAT, rest: "bank-1" }), "gast", initialState()), "bank-1");
  assert.throws(() => roomOf({ ...SEAT, rest: "Bank 1" }), "der Name ist eine ID");
});

test("FA-E-51: es zählt der Ruheplatz des Platzes, der gerade gilt", () => {
  const room = roomOf({ ...SEAT, x: 500, visibleIf: { flag: "pause" } }, { ...SEAT, rest: "bank-1", visibleIf: { not: { flag: "fort" } } });
  assert.equal(restOf(room, "gast", stateWith()), "bank-1");
  assert.equal(restOf(room, "gast", stateWith(["pause"])), undefined, "steht am ersten Platz");
  assert.equal(restOf(room, "gast", stateWith(["fort"])), undefined, "nicht zu sehen");
  assert.equal(restOf(room, "niemand", stateWith()), undefined);
});

test("FA-E-51: wer läuft oder woanders steht, sitzt nicht. Wer sich nur umdreht, sitzt weiter", () => {
  const room = roomOf({ ...SEAT, rest: "bank-1" }), { x, y } = placementOf(room, "gast", initialState());
  assert.equal(restOf(room, "gast", stateWith([], { x, y })), "bank-1", "Pose aus face");
  assert.equal(restOf(room, "gast", stateWith([], { x, y, path: [[300, 300]] })), undefined, "läuft los");
  assert.equal(restOf(room, "gast", stateWith([], { x: 300, y: 300 })), undefined, "steht woanders");
  assert.equal(restOf(room, "gast", stateWith([], { x, y: 300 })), undefined);
});

test("FA-E-51: eine Pose gilt nur im aktuellen Raum. Steht die Figur auch anderswo auf einem Platz, sitzt sie dort weiter", () => {
  const seat = { ...SEAT, rest: "bank-1" }, here = roomNamed("r", { ...SEAT, x: 600 }), there = roomNamed("s", seat);
  for (const pose of [undefined, { x: 300, y: 300 }, { x: 600, y: 200, path: [[300, 300]] }]) {
    assert.equal(restOf(here, "gast", stateWith([], pose)), undefined, "hier nennt ihr Platz keinen");
    assert.equal(restOf(there, "gast", stateWith([], pose)), "bank-1", "der Weg hier geht den Platz dort nichts an");
    assert.equal(restOf(roomNamed("r", seat), "gast", stateWith([], pose)), pose ? undefined : "bank-1", "derselbe Platz im aktuellen Raum");
  }
});
