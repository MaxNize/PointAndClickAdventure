import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D, Scene } from "three/webgpu";
import { glassMap, glassOf, wearGlass } from "../../render/glassLight.ts";
import { noCanvas } from "../../world/noCanvas.ts";
import { createStage } from "../../world/stage.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { putGlass } from "./glass.ts";
import { createLevels } from "./levels.ts";
import { forgetMainLight, mainLight } from "./mainLight.ts";
import { attachLights } from "./roomLight.ts";
import { setLitRooms } from "./rooms.ts";
import { seatOf } from "./shared.ts";
import { ROOMS } from "./testRooms.ts";
import type { LightSpec, RoomLight } from "./values.ts";

const ROOM = "glasprobe";
/** Ein Raum, dessen Hauptlicht durch eine Scheibe von 2 × 1 Bildpunkten scheint: links Rot, rechts Blau */
function scene(main: Partial<LightSpec> & { glass?: string }) {
  const spec = { name: "lampe", type: "spot", position: [0, 4, -1], target: [0, 0, 2], angle: 40, color: "#ffffff", intensity: 1, shadow: "static", ...main } as unknown as LightSpec;
  const values = { ...ROOMS[0]!, room: ROOM, lights: [spec] } as RoomLight, pane = new Object3D();
  pane.userData.glass = { size: [2, 1], width: 2, height: 1, rgb: Buffer.from([255, 0, 0, 0, 0, 255]).toString("base64") };
  forgetMainLight(ROOM); setLitRooms([values]);
  return { values, pane, lamp: mainLight(ROOM) };
}

test("FA-E-33: Buntes Glas: Das Hauptlicht trägt das Bild der Scheibe, bis der Raum geht", () => {
  const { values, pane, lamp } = scene({ glass: "anchor:glas" }), asked: string[] = [];
  const leave = putGlass(values, (name) => { asked.push(name); return pane; }), glass = glassOf(lamp)!;
  assert.deepEqual([asked, glass.corner, glass.size], [["anchor:glas"], pane, [2, 1]]);
  assert.deepEqual([...(glass.map.image as unknown as { data: Uint8Array }).data], [255, 0, 0, 255, 0, 0, 255, 255]);
  let gone = 0;
  glass.map.addEventListener("dispose", () => { gone++; });
  leave();
  assert.deepEqual([glassOf(lamp), gone], [undefined, 1]);
});

test("FA-E-33: Buntes Glas: Ohne Knoten oder ohne Bild bleibt das Licht ungefärbt, und die Konsole nennt den Raum", (t) => {
  const warn = t.mock.method(console, "warn", () => {}).mock, { values, lamp } = scene({ glass: "anchor:glas" });
  for (const node of [undefined, new Object3D()]) putGlass(values, () => node)();
  assert.equal(glassOf(lamp), undefined);
  assert.deepEqual(warn.calls.map((c) => /^light\.glass-missing: .*„glasprobe“.*„anchor:glas“/.test(String(c.arguments[0]))), [true, true]);
});

test("FA-E-33: Buntes Glas: Räume ohne „glass“ und eine Sonne als Hauptlicht bekommen keins, ohne Meldung", (t) => {
  const warn = t.mock.method(console, "warn", () => {}).mock;
  for (const main of [{}, { type: "sun", glass: "anchor:glas" }] as const) {
    const { values, pane, lamp } = scene(main as Partial<LightSpec>);
    putGlass(values, () => pane);
    assert.equal(glassOf(lamp), undefined);
  }
  assert.equal(warn.callCount(), 0);
});

for (const file of [true, false]) test(`FA-E-33: Buntes Glas: Solange der Verfolger der Bühne auf dem Platz des Bühnenlichts brennt, färbt dessen Glas nichts, danach wieder (${file ? "mit" : "ohne"} Lichtdatei)`, (t) => {
  noCanvas(t);
  t.mock.method(console, "warn", () => {});
  const id = "buehne", values = ROOMS.find((r) => r.room === id)!, host = values.lights.find((l) => l.shadow)!, stage = createStage({ scene: new Scene(), content, worlds, assets: new Map(), onHit() {} });
  forgetMainLight(id); setLitRooms(ROOMS);
  const lamp = mainLight(id), glass = { map: glassMap(new Uint8Array(4), 1, 1), corner: new Object3D(), size: [1, 1] } as const, now: Record<string, number> = {};
  wearGlass(lamp, glass);
  const light = attachLights(stage, [values], { main: mainLight, baked: () => file });
  const levels = createLevels(values, { lightLevel: (name) => now[name] ?? 1 }, { lights: light.rigs.get(id)!.room, shown: () => true, seat: (at, before, spec) => light.seat(id, at, before, spec) });
  const shows = (saal: number, spot: number) => { Object.assign(now, { [host.name]: saal, spot }); levels.update(0, true); return glassOf(lamp); };
  assert.equal(values.lights.find((l) => l.name === "spot") && seatOf(values.lights.find((l) => l.name === "spot")!), host.name, "Der Verfolger sitzt auf dem Platz des Bühnenlichts");
  assert.deepEqual([shows(1, 0), shows(0, 1), shows(0, 0.5), shows(1, 0)], [glass, undefined, undefined, glass]);
  // Geht der Raum, solange der Verfolger brennt, ist das Glas beim Wiederkommen wieder da.
  shows(0, 1); wearGlass(lamp, undefined); wearGlass(lamp, glass);
  assert.equal(glassOf(lamp), glass);
});
