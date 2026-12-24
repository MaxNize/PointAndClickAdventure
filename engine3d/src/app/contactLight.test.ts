import assert from "node:assert/strict";
import test from "node:test";
import { Group, SpotLight, Vector3, type Light } from "three/webgpu";
import { mainLight } from "../features/light/index.ts";
import { towardLamp, type ContactSource } from "../render/contact.ts";
import { createControls } from "../render/controls.ts";
import type { Stage } from "../world/stage.ts";
import { worlds } from "../world/testWorld.ts";
import { createContactLight } from "./contactLight.ts";

const seat = (name: string, intensity: number): Light => Object.assign(new SpotLight(0xffffff, intensity), { name });
const fixture = (id: string, intensity = 5) => {
  const controls = createControls(), set: (ContactSource | undefined)[] = [], lights = new Map([["werkstatt", [seat("sonne", intensity)]], ["galerie", [seat("oberlicht", 1)]]]);
  const room = (name: string) => ({ id: name, world: worlds.get(name)!, group: new Group() }), stage = { active: room(id), lights: (name: string) => lights.get(name) ?? [] };
  const update = createContactLight(stage as unknown as Stage, { controls, setContact: (s) => void set.push(s) });
  return { controls, set, stage, lights, room, update };
};

test("FA-E-38: Kontaktschatten folgen dem lebenden Hauptlicht des Raums: Ort von der Lampe, Stärke von ihrem Platz", () => {
  const { set, lights, update } = fixture("werkstatt");
  update(0);
  assert.equal(set[0]!.lamp, mainLight("werkstatt"));
  assert.equal(set[0]!.glow, lights.get("werkstatt")![0]);
});

test("FA-E-38: An der Tür gehen die Kontaktschatten erst aus und dann mit dem Licht des neuen Raums an, beim Start stehen sie sofort", () => {
  const { controls, set, stage, room, update } = fixture("werkstatt"), full = controls.contactStrength.value;
  update(0);
  assert.equal(controls.contactStrength.value, full);
  stage.active = room("galerie");
  update(0.15);
  assert.deepEqual([set.length, +(controls.contactStrength.value / full).toFixed(3)], [1, 0.5]);
  update(0.2);
  assert.deepEqual([set.at(-1)!.lamp, controls.contactStrength.value], [mainLight("galerie"), 0]);
  update(0.3);
  assert.equal(controls.contactStrength.value, full);
});

test("FA-E-38: Die Richtung zum Licht ist bei der Sonne überall gleich, bei einem Kegel zeigt sie von jedem Punkt zur Lampe", () => {
  const sun = mainLight("werkstatt"), spot = new SpotLight();
  for (const o of [sun, sun.target]) o.updateMatrixWorld();
  assert.ok(towardLamp(sun, new Vector3()).distanceTo(towardLamp(sun, new Vector3(5, 0, 5))) < 1e-9);
  assert.ok(towardLamp(sun, new Vector3()).y > 0.3, "von oben");
  spot.position.set(4, 3, 0); spot.updateMatrixWorld();
  assert.deepEqual(towardLamp(spot, new Vector3(4, 0, 0)).toArray(), [0, 1, 0]);
  assert.ok(towardLamp(spot, new Vector3(0, 0, 0)).x > 0.7 && towardLamp(spot, new Vector3(8, 0, 0)).x < -0.7);
  // Die Lampe wandert, die Richtung mit ihr.
  spot.position.x = 0; spot.updateMatrixWorld();
  assert.deepEqual(towardLamp(spot, new Vector3(0, 0, 0)).toArray(), [0, 1, 0]);
});
