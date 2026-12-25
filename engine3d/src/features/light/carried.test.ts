// Getragene Lampen (FA-E-34): Sie folgen dem Ort ihrer Übergabe samt Schatten, und nach einem Raumwechsel bleibt nichts zurück.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Scene, Vector3, type Light, type SpotLight } from "three/webgpu";
import { fragmentSchema } from "../../world/schema.ts";
import { createStage } from "../../world/stage.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { createCarried, lampPlace } from "./carried.ts";
import { layerWeights } from "./levels.ts";
import { lookOf } from "./mirrors.ts";
import { attachLights } from "./roomLight.ts";
import { nearOf } from "./shared.ts";
import { WERKSTATT } from "./testRooms.ts";
import type { LightSpec, RoomLight } from "./values.ts";

const pen = new Proxy({}, { get: (_, key) => (key === "measureText" ? () => ({ width: 10 }) : () => {}), set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) } });

const FRAME = 1 / 60, ROOM = WERKSTATT.room, HOME = [2, 1, 2] as const, carried = { carried: "splitter", bake: "none", position: HOME, color: 0x8dffbd, intensity: 6 } as const;
const GLOW = { ...carried, name: "schein", type: "point" } as LightSpec, BEAM = { ...carried, name: "strahl", type: "spot", shadow: true, target: [3, 1.9, 0] } as LightSpec;
const VALUES: RoomLight = { ...WERKSTATT, lights: [...WERKSTATT.lights.filter((l) => l.shadow).slice(0, 1), BEAM, GLOW] };

/** Hand, Pegel und Raum von Hand gestellt. `at` ist raumlokal. */
function hand() {
  const world = { at: undefined as Vector3 | undefined, level: 1, shown: true }, seen = new Map<string, { at: Vector3; target: Vector3 }>();
  const lamps = createCarried(VALUES, { held: ({ give }, out) => (give === "splitter" && world.at ? out.copy(world.at) : undefined), level: () => world.level, shown: () => world.shown, move: ({ name }, at, target) => void seen.set(name, { at: at.clone(), target: target.clone() }) });
  return { world, seen, step: (n = 1) => { for (let i = 0; i < n; i++) lamps.update(FRAME); }, now: (name = "strahl") => seen.get(name)?.at.toArray().map((v) => +v.toFixed(4)) };
}

test("FA-E-34: Die getragene Lampe sitzt in jedem Bild am Ort der Übergabe, der Kegel zielt weiter auf sein festes Ziel", () => {
  const { world, seen, step } = hand();
  world.at = new Vector3(4, 1.2, 1); world.level = 0; step(); world.level = 1;
  for (let i = 0; i < 120; i++) {
    world.at.x -= 0.015; step();
    for (const { at } of seen.values()) assert.ok(at.distanceTo(world.at) < 0.01, `Bild ${i}: ${at.distanceTo(world.at).toFixed(3)} m daneben`);
  }
  assert.deepEqual(seen.get("strahl")!.target.toArray(), [...BEAM.target!]);
  assert.ok(seen.get("schein")!.target.y < seen.get("schein")!.at.y, "Der Platz einer Punktlampe zeigt nach unten");
});

test("FA-E-34: Ein Versatz zählt vom Gegenstand aus in Blickrichtung dessen, der ihn hält, ohne Angabe sitzt sie darin", () => {
  const at = new Vector3(1, 1.45, 2), out = new Vector3();
  for (const [ahead, wanted] of [[[0, 0, 1], [1, 1.15, 2.6]], [[1, 0, 0], [1.6, 1.15, 2]]] as const) assert.ok(lampPlace({ give: "s", ahead: 0.6, up: -0.3 }, { at, ahead: new Vector3(...ahead) }, out).distanceTo(new Vector3(...wanted)) < 1e-9);
  assert.ok(lampPlace({ give: "s" }, { at, ahead: new Vector3(1, 0, 0) }, out).equals(at));
});

test("FA-E-34: Ohne Halter bleibt sie, bis sie aus ist, dann wartet sie auf „position“", () => {
  const { world, step, now } = hand();
  step();
  assert.equal(now(), undefined, "niemand hält etwas, niemand stellt etwas");
  world.at = new Vector3(4, 1, 1); step(300);
  world.at = undefined; world.level = 0.4; step(5);
  assert.deepEqual(now(), [4, 1, 1]);
  world.level = 0; step();
  assert.deepEqual(now(), [...HOME]);
});

test("FA-E-34: Greift wieder jemand danach, solange sie leuchtet, springt sie nicht, ist sie aus, steht sie sofort dort", () => {
  const { world, seen, step, now } = hand();
  world.level = 0; world.at = new Vector3(4, 1, 1); step();
  assert.deepEqual(now(), [4, 1, 1]);
  world.level = 1; world.at = undefined; step(3); world.at = new Vector3(5, 1, 1);
  let last = seen.get("strahl")!.at;
  for (let i = 0; i < 90; i++) { step(); const { at } = seen.get("strahl")!; assert.ok(at.distanceTo(last) < 0.12, `Bild ${i}: springt`); last = at; }
  assert.ok(last.distanceTo(world.at) < 0.01);
});

test("FA-E-34: Ist sie im ersten Bild mit Halter schon an, steht sie sofort in der Hand und fegt nicht von „position“ durchs Bild", () => {
  const start = hand();
  start.world.at = new Vector3(5, 1, 1); start.step();
  assert.deepEqual(start.now(), [5, 1, 1], "nach dem Laden");
  start.world.shown = false; start.step(); start.world.shown = true; start.step();
  assert.deepEqual(start.now(), [5, 1, 1], "Raum per Schnitt betreten");
  const together = hand();
  together.world.level = 0; together.step(3); together.world.level = 0.1; together.world.at = new Vector3(5, 1, 1); together.step();
  assert.deepEqual(together.now(), [5, 1, 1], "Licht und Halter am selben Flag");
});

test("FA-E-34: Ist der Raum nicht zu sehen, steht sie auf „position“, auch wenn sie noch an wäre", () => {
  const { world, step, now } = hand();
  world.at = new Vector3(4, 1, 1); step(300); world.shown = false; step();
  assert.deepEqual(now(), [...HOME]);
});

test("FA-E-34: Raumlampe, Schattenkamera, Figuren und Türen bekommen denselben Ort, und kommt der Raum wieder, steht alles auf Anfang", () => {
  const stage = createStage({ scene: new Scene(), content, worlds, assets: new Map(), onHit() {} });
  stage.setActive(ROOM);
  const light = attachLights(stage, [], { baked: () => true }), { group } = stage.room(ROOM), at = new Vector3(1, 1.45, 3);
  group.updateWorldMatrix(true, false);
  light.enter(VALUES);
  const lender = () => light.rigs.get(ROOM)!.lenders!.children.find((l) => l.name === BEAM.name) as SpotLight, seat = (name: string) => light.rigs.get(ROOM)!.room.find((l) => l.name === name) as Light, world = group.localToWorld(at.clone());
  assert.equal(lender().shadow.camera.near, 0.2, "sonst fehlt der Schatten dessen, der sie trägt");
  for (const spec of [BEAM, GLOW]) light.move(ROOM, spec, at, new Vector3(...(spec.target ?? [at.x, 0, at.z])));
  for (const g of [light.figures, light.doors]) { g.follow(ROOM); g.update(1); }
  for (const l of [lender(), seat(BEAM.name), seat(GLOW.name)]) assert.ok(l.position.distanceTo(at) < 1e-9, l.name);
  for (const g of [light.figures, light.doors]) assert.equal(g.lights.filter((l) => l.intensity > 0 && l.position.distanceTo(world) < 1e-6).length, 2, "Strahl und Schein");
  light.leave(ROOM); light.enter(VALUES);
  for (const l of [lender(), seat(BEAM.name), seat(GLOW.name)]) assert.deepEqual(l.position.toArray(), [...HOME], `${l.name} steht noch, wo sie zuletzt war`);
});

test("FA-E-34: Auch ohne Lichtdatei wandern beide Lampen mit, dort ist der Schein eine echte Punktlampe ohne Ziel", () => {
  const stage = createStage({ scene: new Scene(), content, worlds, assets: new Map(), onHit() {} }), light = attachLights(stage, [], { baked: () => false }), at = new Vector3(1, 1.45, 3), target = new Vector3(1, 0.45, 3);
  light.enter(VALUES);
  for (const spec of [GLOW, BEAM]) {
    light.move(ROOM, spec, at, target);
    const lamp = stage.lights(ROOM).find((l) => l.name === spec.name)!;
    assert.ok(lamp.position.distanceTo(at) < 1e-6, `„${spec.name}“ steht bei ${lamp.position.toArray().join(" / ")}`);
  }
  light.detach();
});
test("FA-E-34: Eine getragene Lampe löst keine neue Spiegelaufnahme aus und zählt nicht zum Gebackenen", () => {
  let level = 0;
  const drives = { lightLevel: (name: string) => (name === "strahl" || name === "schein" ? level : 1), shown: new Map<string, number>() }, off = lookOf({ values: VALUES, drives });
  level = 1;
  assert.deepEqual(lookOf({ values: VALUES, drives }), off);
  assert.deepEqual([...layerWeights(VALUES, drives).keys()].filter((k) => k === "strahl" || k === "schein"), []);
});

test("FA-E-34: „near“ in der Datei geht vor, ohne „carried“ bleibt es bei 0,5 m", () => {
  assert.deepEqual([nearOf({ ...BEAM, near: 0.3 } as LightSpec), nearOf({ ...BEAM, carried: undefined } as LightSpec)], [0.3, 0.5]);
});

test("FA-E-34: „carried“ verlangt eine Lampe in Echtzeit mit festem Ort und beim Kegel ein Ziel", () => {
  const good = { type: "spot", position: [1, 1, 1], target: [0, 1, 0], color: "#8dffbd", intensity: 4, bake: "none", shadow: "dynamic", carried: "splitter" };
  const fits = (more: object) => fragmentSchema.safeParse({ schemaVersion: 1, lights: { strahl: { ...good, ...more } } }).success;
  assert.ok(fits({}) && fits({ type: "point", target: undefined, shadow: undefined }) && fits({ carried: { give: "splitter", ahead: 0.6, up: -0.3 } }));
  for (const more of [{ bake: undefined }, { bake: "bounce" }, { type: "sun" }, { target: undefined }, { figures: true }, { rotate: "spiegel" }, { position: undefined, node: "light:x" }, { carried: "Groß" }, { carried: { ahead: 0.6 } }, { carried: { give: "splitter", up: 2 } }]) assert.ok(!fits(more), JSON.stringify(more));
});
