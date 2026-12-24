import assert from "node:assert/strict";
import { test } from "node:test";
import type { SpotLight } from "three/webgpu";
import { placeLamps, type LightSpec, type RoomLight } from "./values.ts";
import { mainLight, mainLightRooms } from "./mainLight.ts";
import { buildLight, createRoomRig } from "./rig.ts";
import { WERKSTATT } from "./testRooms.ts";

test("FA-E-34: Das Hauptlicht ist immer dieselbe Lampe und steht in der Liste des Raums", () => {
  const sun = mainLight("werkstatt"), rig = createRoomRig(WERKSTATT, 2048, sun);
  assert.equal(mainLight("werkstatt"), sun);
  assert.equal(rig.sun, sun);
  assert.equal(rig.room.filter((l) => l.castShadow).length, 1);
  assert.ok(rig.figures.includes(sun), "Figuren hätten sonst eine zweite Sonne");
  assert.deepEqual(sun.position.toArray(), [...WERKSTATT.lights[0]!.position]);
});

test("FA-E-34: Jeder Raum hat ein Hauptlicht, ein unbekannter Raum sagt, wo es eins gibt", () => {
  assert.deepEqual(mainLightRooms().sort(), ["buehne", "foyer", "galerie", "maschinenraum", "werkstatt"]);
  assert.throws(() => mainLight("keller"), /light\.main-missing: Raum „keller“ .*werkstatt/);
});

test("FA-E-34: Eine Lampe an einem Knoten steht dort und zeigt nach unten, ohne Knoten fällt sie weg", () => {
  const at = { ...WERKSTATT, lights: [WERKSTATT.lights[0]!, { name: "glut", type: "point", position: [0, 0, 0], node: "light:glut", color: 0xff0000, intensity: 1 }] } satisfies RoomLight;
  assert.deepEqual(placeLamps(at, () => [1, 2, 3]).values.lights[1], { ...at.lights[1], position: [1, 2, 3], target: [1, 1, 3] });
  const without = placeLamps(at, () => undefined);
  assert.deepEqual([without.values.lights, without.missing], [[at.lights[0]], ["glut (light:glut)"]]);
});

test("FA-E-34: Mit „near“ beginnt die Schattenkarte eines Kegels dort, ohne bei 0,5 m", () => {
  const near = (extra: object) => (buildLight({ name: "abendsonne", type: "spot", position: [0, 7, -14], color: 0xffffff, intensity: 1, shadow: true, ...extra } as LightSpec) as SpotLight).shadow.camera.near;
  assert.deepEqual([near({}), near({ near: 8 })], [0.5, 8]);
});

test("FA-E-34: Der Kegel im Dunst der Bühne beginnt nah an der Lampe, der mit `near` dort, die anderen Hauptlichter behalten ihre Schattenkamera", () => {
  const near = Object.fromEntries(mainLightRooms().map((room) => { const { shadow } = mainLight(room); return [room, [shadow.camera.near, +shadow.bias.toFixed(6)]]; }));
  assert.deepEqual(near, { werkstatt: [1, -0.0005], maschinenraum: [0.5, -0.0005], foyer: [1, -0.0005], galerie: [8, -0.0005], buehne: [0.2, -0.0002] });
});
