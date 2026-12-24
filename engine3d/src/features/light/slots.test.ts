import { createFakeGpu, type FakeGpu } from "../../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, DataTexture, Group, Mesh, Vector3, type Light, type NodeMaterial, type SpotLight } from "three/webgpu";
import { lights as lightsNode, pmremTexture, uniform } from "three/tsl";
import { createLibrary } from "../../materials/library.ts";
import { isRoomMaterial } from "../../materials/roomMaterial.ts";
import { withoutShadowCache } from "../../render/shadowCache.ts";
import { settleShaders } from "../../render/sameShaders.ts";
import { bakedLight } from "../../render/baked/sample.ts";
import { createRoomRig, createSlotRig, type RoomRig } from "./rig.ts";
import { ROOMS, WERKSTATT } from "./testRooms.ts";
import { assignSlots } from "./slots.ts";
import { checkSeats, FIGURE_PLAN, figureLamps, ROOM_PLAN, roomLamps, seatLamps, shadowNames } from "./seats.ts";
import type { LightSpec, RoomLight } from "./values.ts";

const ROTUNDE = ROOMS.find((r) => r.room === "foyer")!;
const WARN: LightSpec = { name: "warnlampe", type: "spot", position: [2, 3, 1], target: [2, 0, 3], color: 0xff3010, intensity: 40, range: 8, angle: 25, soft: 0.4, shadow: true };
const plus = (values: RoomLight, ...more: LightSpec[]): RoomLight => ({ ...values, lights: [...values.lights, ...more] });
const lamp = (name: string, type: LightSpec["type"] = "point"): LightSpec => ({ name, type, position: [1, 2, 3], color: 0xffffff, intensity: 5 });

test("FA-E-34: Jeder Raum passt auf die Plätze, Sonne und Kegel nehmen denselben", () => {
  for (const room of ROOMS) {
    assert.deepEqual(checkSeats(room), [], room.room);
    const { room: lamps, sun } = createSlotRig(room);
    assert.deepEqual(lamps.map((l) => [l.type, l.castShadow]), [["SpotLight", true], ["SpotLight", true], ["DirectionalLight", false], ["SpotLight", false], ["SpotLight", false], ["PointLight", false]], room.room);
    const main = lamps[0] as SpotLight, wanted = roomLamps(room, true).find((l) => l.shadow)!;
    assert.deepEqual([main.name, main.intensity, main.color.getHex()], [wanted.name, wanted.intensity, wanted.color]);
    // Aus Sicht des Raums kommt das Licht aus derselben Richtung wie von der echten Lampe.
    const at = new Vector3(3, 0, 3), to = (l: { position: Vector3 }) => l.position.clone().sub(wanted.type === "sun" ? main.target.position : at).normalize();
    assert.ok(to(main).angleTo(wanted.type === "sun" ? sun.position.clone().sub(sun.target.position) : to(sun)) < 1e-6, room.room);
  }
});

test("FA-E-34: Zu viele Lampen melden sich mit Raum und Namen, keine fällt still weg", () => {
  const many = plus(ROTUNDE, WARN, lamp("mond", "sun"), lamp("eins"), lamp("zwei"));
  assert.deepEqual(roomLamps(many, true).length, 5);
  assert.deepEqual(checkSeats(plus(ROTUNDE, WARN, lamp("eins"), lamp("zwei"))), []);
  const seven = plus(many, lamp("drei"), lamp("vier"));
  assert.throws(() => createSlotRig(seven), /light\.slots-full: „foyer“ will 4 Raumlampen vom Typ point oder spot \(eins, zwei, drei, vier\), es gibt 2 Plätze/);
  assert.match(checkSeats(plus(ROTUNDE, WARN, { ...WARN, name: "dritte" })).join("\n"), /3 Raumlampen mit Schatten \(opaion, warnlampe, dritte\), es gibt 2 Plätze/);
});

test("FA-E-34: Die zweite Schattenlampe sitzt bei Figuren auf demselben Platz wie im Raum, auch wenn das Hauptlicht nur dem Raum gilt", () => {
  const values = plus({ ...ROTUNDE, lights: ROTUNDE.lights.map((l) => (l.name === "opaion" ? { ...l, roomOnly: true as const } : l)) }, WARN), shadows = shadowNames(roomLamps(values, true));
  assert.deepEqual(shadows, ["opaion", "warnlampe"]);
  assert.deepEqual(seatLamps("foyer", figureLamps(values, true), FIGURE_PLAN, shadows).slice(0, 2).map((s) => s?.name), [undefined, "warnlampe"]);
  assert.deepEqual(assignSlots("foyer", roomLamps(values, true), ROOM_PLAN).map((v) => v.name), ["opaion", "warnlampe", "", "", ""]);
});

test("FA-E-34: Eine gebackene Lampe mit „shadow“ meldet sich, sonst verlöre die zweite Schattenlampe still ihren Platz", () => {
  const full: LightSpec = { ...WARN, name: "deckenlampe", bake: "full" }, values = plus(ROTUNDE, full, WARN);
  // So sähe es ungeprüft aus, wenn das Hauptlicht nur dem Raum gilt: Die Deckenlampe sitzt auf Platz eins und lieh sich dessen Schatten.
  const hidden = { ...values, lights: values.lights.map((l) => (l.name === "opaion" ? { ...l, roomOnly: true as const } : l)) };
  assert.deepEqual(seatLamps("foyer", figureLamps(hidden, true), FIGURE_PLAN, shadowNames(roomLamps(hidden, true))).slice(0, 2).map((s) => s?.name), ["deckenlampe", "warnlampe"]);
  for (const wrong of [values, { ...ROTUNDE, lights: [full, ...ROTUNDE.lights] }, plus(ROTUNDE, { ...full, bake: "none", standIn: true }), { ...ROTUNDE, figures: [...ROTUNDE.figures, { ...full, bake: "none" as const }] }])
    assert.match(checkSeats(wrong).join("\n"), /light\.shadow-unseated: Lampe „deckenlampe“ in „foyer“/);
  assert.deepEqual(checkSeats(plus(ROTUNDE, { ...full, shadow: false }, WARN)), []);
});

const pixel = () => { const t = new DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };
/** Aufnahme eines Raums in der Form, die der Generator von three liefert */
const mirror = () => { const t = new DataTexture(new Uint8Array(768 * 1024 * 4), 768, 1024); t.mapping = 306 as never; /* CubeUVReflectionMapping */ t.needsUpdate = true; return t; };
const NAMES = ["holz-dunkel", "eisen-matt", "nietenstahl-wand"] as const;
/** Ein Raum mit eigenen Materialien, seine Lampen daneben. `inScene`: Lampen in der Szene, wie es früher war */
function build(gpu: FakeGpu, values: RoomLight, { free = false, inScene = false } = {}) {
  const rig: RoomRig = free ? createRoomRig(values) : createSlotRig(values), node = lightsNode([...rig.room]), library = createLibrary({ lights: node }), group = new Group(), lamps = new Group();
  const baked = bakedLight({ vertices: { color: pixel(), direction: pixel() }, map: { color: pixel(), direction: pixel() }, uv: pixel() }, 64);
  const reflection = pmremTexture(mirror()).mul(uniform(values.environment.intensity)) as unknown as NodeMaterial["envNode"];
  for (const name of NAMES) {
    const material = library.get(name) as NodeMaterial, mesh = new Mesh(new BoxGeometry(), material);
    if (isRoomMaterial(material)) Object.assign(material, { bakedNode: baked, allBaked: true });
    material.envNode = reflection;
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    group.add(mesh);
  }
  for (const l of rig.room) lamps.add(l, ...("target" in l ? [l.target as Light] : []));
  if (rig.lenders) lamps.add(rig.lenders);
  lamps.updateMatrixWorld(true);
  gpu.scene.add(group);
  if (inScene) gpu.scene.add(lamps);
  return rig;
}
const show = async (gpu: FakeGpu) => { await gpu.compile(); gpu.draw(); gpu.draw(); };

test("FA-E-34: Ein Raum mit Kegel bringt nach einem mit Sonne keine Programme mit und baut am sichtbaren nichts neu auf", async () => {
  const gpu = await createFakeGpu();
  settleShaders(gpu.renderer);
  build(gpu, WERKSTATT);
  assert.ok((await gpu.count(() => show(gpu))).pipelines > 3, "Der erste Raum übersetzt");
  build(gpu, ROTUNDE);
  const second = await gpu.count(() => show(gpu));
  // Die eigene Bibliothek des Raums baut ihre Shader auf der CPU noch auf. Mehr als die drei darf es nicht sein.
  assert.deepEqual([second.pipelines, second.modules, second.nodes], [0, 0, NAMES.length]);
});

test("FA-E-34: Gegenprobe: Freie Listen und Lampen in der Szene fallen beim Zählen auf", async () => {
  const gpu = await createFakeGpu();
  build(gpu, WERKSTATT, { free: true, inScene: true });
  await show(gpu);
  build(gpu, ROTUNDE, { free: true, inScene: true });
  const second = await gpu.count(() => show(gpu));
  assert.ok(second.pipelines >= NAMES.length, `${second.pipelines} Programme`);
  assert.ok(second.nodes >= 2 * NAMES.length, `${second.nodes} Aufbauten`);
});

test("FA-E-34: Die Lampe auf dem zweiten Schattenplatz geht an, ohne dass etwas gebaut wird", async () => {
  const gpu = await createFakeGpu(), rig = build(gpu, plus(WERKSTATT, { ...WARN, intensity: 0 })), warn = rig.room[1] as SpotLight;
  await show(gpu);
  const drawn = () => (rig.shadows[1]!.lamp.shadow.matrix.elements[0]);
  const before = drawn();
  assert.deepEqual(await gpu.count(() => { warn.intensity = 40; gpu.draw(); gpu.draw(); }), { pipelines: 0, modules: 0, nodes: 0 });
  assert.equal(drawn(), before, "Die Karte stand schon beim Aufwärmen, mit derselben Kamera");
  assert.notEqual(before, 1, "Der Platz wurde nie gezeichnet");
});

/** `seen`: Lampen, deren Karte das Netz gezeichnet hat */
const newMesh = (gpu: FakeGpu, x: number) => { const { material } = (gpu.scene.children[0] as Group).children[0] as Mesh, mesh = new Mesh(new BoxGeometry(), material);
  mesh.castShadow = true; mesh.frustumCulled = false; mesh.position.x = x; gpu.scene.add(mesh);
  const seen: string[] = [];
  mesh.onBeforeShadow = () => { seen.push(gpu.scene.name.replace("Schattenkarte / ", "")); };
  return { mesh, seen };
};

test("FA-E-34: Beim Aufwärmen zeichnet auch eine dunkle Lampe ihre Karte, damit das erste Einschalten nichts aufbaut", async () => {
  const gpu = await createFakeGpu();
  build(gpu, plus(WERKSTATT, { ...WARN, intensity: 0 }));
  await show(gpu); // wie die Aufnahme der Spiegelung: Jeder Platz hat danach einmal gezeichnet
  const late = newMesh(gpu, 1);
  gpu.draw();
  assert.deepEqual([...new Set(late.seen)], ["sonne"], "Im Spiel zeichnet die dunkle Lampe nicht");
  late.seen.length = 0;
  withoutShadowCache(() => gpu.draw());
  assert.deepEqual([...new Set(late.seen)], ["sonne", "warnlampe"]);
});

test("FA-E-34: Nach dem Aufwärmen zeichnet die Karte nur Bewegtes, ohne neue Programme", async () => {
  const gpu = await createFakeGpu();
  settleShaders(gpu.renderer);
  build(gpu, WERKSTATT);
  const still = newMesh(gpu, 1), wheel = newMesh(gpu, 2);
  await show(gpu);
  wheel.mesh.position.x++; gpu.scene.updateMatrixWorld(); gpu.draw();
  still.seen.length = wheel.seen.length = 0;
  assert.deepEqual(await gpu.count(() => { for (let i = 0; i < 3; i++) { wheel.mesh.position.x++; gpu.draw(); } }), { pipelines: 0, modules: 0, nodes: 0 });
  assert.deepEqual([still.seen.length, wheel.seen.length], [0, 3]);
  gpu.draw();
  assert.equal(wheel.seen.length, 3, "Steht alles, wird nichts gezeichnet");
});
