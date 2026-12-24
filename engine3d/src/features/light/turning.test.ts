import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3, type SpotLight } from "three/webgpu";
import { createSlotRig } from "./rig.ts";
import { ROOMS } from "./testRooms.ts";
import { createTurning } from "./turning.ts";
import type { LightSpec, RoomLight } from "./values.ts";

const WARN: LightSpec = { name: "warnlampe", type: "spot", position: [2, 3, 1], target: [5, 1, 1], color: 0xff3010, intensity: 40, shadow: true, bake: "none", rotate: "spiegel" };
const HALL: RoomLight = { ...ROOMS.find((r) => r.room === "foyer")!, room: "halle" };

function setup() {
  const state = { visible: true, turns: 0, level: 1 }, seen: Vector3[] = [];
  const room = { group: state, drives: { turns: (motion: string) => (motion === "spiegel" ? state.turns : 0), lightLevel: () => state.level } };
  const turning = createTurning([{ ...HALL, lights: [...HALL.lights, WARN] }], () => room, (id, name, to) => { assert.deepEqual([id, name], ["halle", "warnlampe"]); seen.push(to.clone()); });
  return { state, seen, turning };
}

test("FA-E-34: Das Ziel läuft im Kreis um die Lampe, gleich weit und gleich hoch, gegen den Uhrzeiger wie der Spiegel", () => {
  const { state, seen, turning } = setup();
  for (const [turns, at] of [[0.25, [2, 1, -2]], [7.5, [-1, 1, 1]], [8, [5, 1, 1]]] as const) {
    state.turns = turns; turning.update();
    assert.ok(seen.at(-1)!.distanceTo(new Vector3(...at)) < 1e-9, `${turns}: ${seen.at(-1)!.toArray()}`);
  }
});

test("FA-E-34: Steht die Bewegung, ist die Lampe aus oder der Raum nicht zu sehen, stellt niemand etwas", () => {
  const { state, seen, turning } = setup();
  turning.update();
  state.turns = 0.3; state.level = 0; turning.update();
  state.level = 1; state.visible = false; turning.update();
  assert.equal(seen.length, 0);
  state.visible = true; turning.update(); turning.update();
  assert.equal(seen.length, 1);
});

test("FA-E-34: Warnlampe und Hauptlicht des Maschinenraums sitzen auf ihren Plätzen, nur die Warnlampe dreht", () => {
  const values = ROOMS.find((r) => r.room === "maschinenraum")!, rig = createSlotRig({ ...values, lights: values.lights.map((l) => (l.node ? { ...l, target: l.target ?? ([0, 0, 0] as const) } : l)) });
  assert.deepEqual(rig.shadows.map((s) => s.name), ["deckenlampe", "warnlampe"]);
  assert.deepEqual(values.lights.filter((l) => l.rotate).map((l) => l.name), ["warnlampe"]);
  // `aim` in roomLight.ts findet Platz und Schattenkamera am Namen.
  const lender = rig.lenders!.children.find((o) => o.name === "warnlampe") as SpotLight, seat = rig.room.find((l) => l.name === "warnlampe") as SpotLight;
  assert.ok(lender?.target && seat?.target && lender !== seat);
});
