import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, BufferAttribute, BufferGeometry, Group, InstancedMesh, Mesh, MeshStandardNodeMaterial, Vector3, type Object3D, type Vector4 } from "three/webgpu";
import { RoomMaterial } from "../../materials/roomMaterial.ts";
import { copyAsset, indexNodes, markSources, type LoadedAsset } from "../../world/assets.ts";
import { attachBaked, type BakedRoom } from "./attach.ts";
import { LIGHT_VERSION, LIGHT_WIDTH, packDirection, packRgb9e5, parseLight, PROBE_WIDTH, unpackDirection, unpackRgb9e5, type LightEntry, type LightFile } from "./lightFile.ts";
import { sampleProbes, createProbeLight, type ProbeRoom } from "./probes.ts";
import { bakedLight, NONE, type ProbeSlot } from "./sample.ts";
import { shape as bend } from "./shape.ts";

const shape = (points: number) => new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(points * 3), 3));
/** Ein Asset mit einem Netz (Knoten 0), einem Knoten mit zwei Teilnetzen (1) und Instanzen (2) */
function asset(): LoadedAsset {
  const root = new Group(), one = new Mesh(shape(4), new RoomMaterial()), pair = new Group(), a = new Mesh(shape(5), one.material), b = new Mesh(shape(6), one.material), many = new InstancedMesh(shape(3), one.material, 7);
  pair.add(a, b); root.add(one, pair, many);
  markSources(root, new Map<Object3D, { nodes?: number; primitives?: number }>([[one, { nodes: 0, primitives: 0 }], [pair, { nodes: 1 }], [a, { primitives: 0 }], [b, { primitives: 1 }], [many, { nodes: 2 }]]));
  return { root, node: indexNodes(root), clips: [] };
}
const entry = (id: string, node: number, prim: number, offset: number, vertices: number, more: Partial<LightEntry> = {}): LightEntry => ({ asset: id, node, prim, offset, vertices, instances: 1, single: false, ...more });
const NOTHING = { color: new Uint32Array(), direction: new Uint32Array() };
const file = (room: string, entries: LightEntry[]): LightFile => ({ version: LIGHT_VERSION, room, hashes: {}, layers: ["grund"], base: 1, count: 5000, height: 5, map: { size: 0, small: 0, corners: 0 }, probes: { min: [0, 0, 0], count: [2, 2, 2], spacing: 1 }, doors: [], words: 0, entries, data: NOTHING, mapData: NOTHING, smallData: NOTHING, uv: new Float32Array(), probeData: [], words32: new Uint32Array() });
const room = (parts: Record<string, LoadedAsset>): BakedRoom => ({ group: new Group().add(...Object.values(parts).map((p) => p.root)), world: { assets: Object.keys(parts).map((id) => ({ id })) }, asset: (id) => parts[id] });
const mixer = bakedLight();
const slots = (a: LoadedAsset) => { const out: (number[] | undefined)[] = []; a.root.traverse((o) => { if ((o as Mesh).isMesh) out.push((o.userData.baked as Vector4 | undefined)?.toArray()); }); return out; };

test("FA-E-33: Dieselbe GLB in zwei Räumen hat in jedem ihre eigenen Werte", () => {
  const here = asset(), there = copyAsset(here), at = (o: number) => [entry("vogel", 0, 0, o, 4), entry("vogel", 1, 0, o + 4, 5), entry("vogel", 1, 1, o + 9, 6), entry("vogel", 2, 0, o + 15, 3, { instances: 7, single: true })];
  assert.equal(attachBaked(room({ vogel: here }), file("a", at(0)), mixer).meshes, 4);
  attachBaked(room({ vogel: there }), file("b", at(1000)), mixer);
  assert.deepEqual(slots(here), [[0, 4, 1, 1], [4, 5, 1, 1], [9, 6, 1, 1], [15, 1, 0, 1]]);
  assert.deepEqual(slots(there), [[1000, 4, 1, 1], [1004, 5, 1, 1], [1009, 6, 1, 1], [1015, 1, 0, 1]]);
});

test("FA-E-33: Ist ein Asset neuer als das Licht, behält nur dieses das Licht in Echtzeit", (t) => {
  t.mock.method(console, "warn", () => {});
  const [old, changed, good] = [asset(), asset(), asset()], entries = ["alt", "anders", "gut"].flatMap((id, i) => [entry(id, 0, 0, i * 100, 4), entry(id, 1, 0, i * 100 + 4, id === "anders" ? 99 : 5)]);
  const { stale } = attachBaked(room({ alt: old, anders: changed, gut: good }), file("a", entries), mixer, ["alt"]);
  assert.deepEqual(stale, ["alt", "anders"]);
  assert.deepEqual([old, changed].flatMap(slots).filter(Boolean), [], "auch nicht zur Hälfte");
  assert.equal(slots(good).filter(Boolean).length, 2);
});

test("FA-E-33: Abhängen stellt das alte Licht wieder her, Fremdes bleibt unberührt", () => {
  const a = asset(), foreign = new Mesh(shape(4), new MeshStandardNodeMaterial());
  foreign.userData.source = { node: 9, prim: 0 };
  a.root.add(foreign);
  const material = (a.root.children[0] as Mesh).material as RoomMaterial, bake = attachBaked(room({ pult: a }), file("a", [entry("pult", 0, 0, 0, 4), entry("pult", 9, 0, 4, 4)]), mixer);
  assert.ok(material.bakedNode);
  assert.equal(foreign.userData.baked, undefined);
  bake.dispose();
  assert.equal(material.bakedNode, null);
  assert.deepEqual(slots(a).filter(Boolean), []);
});

test("FA-E-33: Eine Tür zwischen den Räumen bleibt bei den Messpunkten, auch wenn sie mitgebacken ist", () => {
  const door = asset(), here = room({ tuer: door });
  new Group().add(door.root);
  assert.equal(attachBaked(here, file("a", [entry("tuer", 0, 0, 0, 4)]), mixer).meshes, 0);
  assert.deepEqual(slots(door).filter(Boolean), []);
});

test("FA-E-33: Ohne Eintrag gilt ein Objekt als nicht gebacken", () => assert.equal(NONE.w, 0));

test("FA-E-33: RGB9E5 hin und zurück", () => {
  for (const c of [[0, 0, 0], [1, 0.5, 0.25], [0.003, 0.001, 0.002], [37.2, 12.9, 0.4], [511.6, 1, 0]] as const) {
    const back = unpackRgb9e5(packRgb9e5(c[0], c[1], c[2])), most = Math.max(...c);
    back.forEach((v, i) => assert.ok(Math.abs(v - c[i]!) <= most / 511, `${c.join()} → ${back.join()}`));
  }
});

test("FA-E-33: Eine kaputte Lichtdatei wird abgelehnt", () => {
  const words = LIGHT_WIDTH * 2 + 8 * PROBE_WIDTH, head = { ...file("saal", [entry("pult", 0, 0, 0, 4)]), data: undefined, count: 4, height: 1, words }, bin = new ArrayBuffer(words * 4);
  assert.equal(parseLight(head, bin).data.direction.length, LIGHT_WIDTH);
  assert.throws(() => parseLight(head, new ArrayBuffer(8)), /light\.file-broken: .*saal/);
  assert.throws(() => parseLight({ ...head, version: 0 }, bin), /light\.file-broken/);
  assert.throws(() => parseLight({ ...head, count: 3 }, bin), /pult/);
});

test("FA-E-33: Die Richtung übersteht das Packen, null bleibt genau null", () => {
  assert.deepEqual(unpackDirection(packDirection(0, 0, 0, 0)), [0, 0, 0, 0]);
  unpackDirection(packDirection(-0.7, 0.2, 1, 0.4)).forEach((v, i) => assert.ok(Math.abs(v - [-0.7, 0.2, 1, 0.4][i]!) < 0.005));
});

test("FA-E-33: Relief ändert die Verteilung, nicht die Menge: g ist im Mittel über alle Richtungen 1, eine Lampe von vorn zählt vierfach", () => {
  for (const length of [0, 0.3, 0.7, 1]) {
    let sum = 0;
    for (let i = 0; i < 1000; i++) sum += bend(length, (2 * i + 1) / 1000 - 1) / 1000;
    assert.ok(Math.abs(sum - 1) < 0.01, `|R| = ${length}: ${sum}`);
  }
  assert.equal(bend(1, 1), 4); assert.equal(bend(1, -1), 0); assert.equal(bend(0, -0.5), 1);
});

test("FA-E-33: Ein Messpunkt in einem gedrehten, verschobenen Raum gibt dasselbe Licht mit gedrehter Richtung", () => {
  const f = file("saal", []), group = new Group(), data = new Float32Array(8 * PROBE_WIDTH);
  // Links dunkel, rechts Lampe in Richtung +x
  for (let p = 0; p < 8; p++) if (p % 2) data.set([1, 1, 1, 0.8, 0, 0], p * PROBE_WIDTH);
  f.probeData = [data];
  group.position.set(10, 0, 5); group.rotation.y = Math.PI / 2; group.updateMatrixWorld(true);
  assert.ok(Math.abs(sampleProbes(f, [2], new Vector3(0.5, 0.5, 0.5), false, new Float32Array(6))[0]! - 1) < 1e-6, "zwischen den Punkten gemittelt, mal Gewicht");
  const box = new Mesh(new BufferGeometry().setFromPoints([new Vector3(-0.1, 0, -0.1), new Vector3(0.1, 0.2, 0.1)]), new RoomMaterial()), light = createProbeLight(), mixer2 = { weights: () => [1], version: 0 };
  box.position.copy(group.localToWorld(new Vector3(1, 0.4, 0.5)));
  light.add(box, { rooms: [{ file: f, mixer: mixer2, group }], direct: true });
  light.update(group);
  const slot = box.userData.probe as ProbeSlot;
  assert.ok(Math.abs(slot.low.x - 1) < 1e-4 && slot.low.w === 1, `Farbe ${slot.low.toArray()}`);
  // +x des Raums zeigt nach der Drehung um 90 Grad nach −z.
  assert.ok(Math.abs(slot.lowDirection.z + 0.8) < 1e-4 && Math.abs(slot.lowDirection.x) < 1e-4, `Richtung ${slot.lowDirection.toArray()}`);
  box.position.set(-20, 0, 0); box.updateMatrixWorld(true); light.update(group);
  assert.equal(slot.low.w, 0, "weit draußen gilt das Grundlicht");
  // Tür: steckt außerhalb des Gitters in der Wand und nimmt trotzdem das Licht des Raums, in dem gespielt wird: das der Wand
  // daneben. Auf einer Fläche wie dieser (nach +z, Licht unter 60 Grad) kommt genau deren Bestrahlungsstärke heraus.
  const WALL = [0.9, 0.9, 0.9, 1.2, 0, 0.9, 1.8];
  const door = new Mesh(box.geometry, box.material), other = new Group();
  door.position.copy(group.localToWorld(new Vector3(2.2, 0.4, 0.5)));
  light.add(door, { rooms: [{ file: { ...f, doors: [{ asset: "tuer", low: f.probeData.map(() => WALL), high: f.probeData.map(() => WALL) }] }, mixer: mixer2, group }], direct: true, door: "tuer" });
  const at = () => (door.userData.probe as ProbeSlot).low;
  light.update(group); assert.equal(at().w, 1);
  { const n = f.probeData.reduce((s, _, i) => s + mixer2.weights()[i]!, 0), R = Math.hypot(1.2, 0.9) / 1.8, C = at().x; assert.ok(Math.abs(C * bend(R, 0.5 / R) - 0.9 * n) < 1e-3, `Wand ${C * bend(R, 0.5 / R)}`); }
  light.update(other, 0.3); assert.ok(at().w > 0.4 && at().w < 0.6, "geht über"); light.update(other, 0.4); assert.equal(at().w, 0);
});

test("FA-E-33: Beim Wechsel in den Nachbarraum blendet das Licht über, und der Grundriss entscheidet, nicht der Kasten", () => {
  const probes = { min: [0, 0, 0] as [number, number, number], count: [2, 2, 2] as [number, number, number], spacing: 4 }, room = (x: number, light: number): ProbeRoom => {
    const group = new Group();
    group.position.x = x; group.updateMatrixWorld(true);
    // Rautenförmig: In den Ecken des Kastens steht man schon draußen.
    return { group, outline: [[2, 0], [4, 2], [2, 4], [0, 2]], file: { probes, doors: [], probeData: [new Float32Array(8 * PROBE_WIDTH).map((_, i) => (i % PROBE_WIDTH < 3 ? light : 0))] }, mixer: { weights: () => [1], version: 0 } };
  };
  const figure = new Mesh(new BoxGeometry(0.2, 1, 0.2), new RoomMaterial()), light = createProbeLight(), rooms = [room(0, 1), room(4, 3)], go = (x: number, z = 2) => { figure.position.set(x, 1, z); figure.updateMatrixWorld(true); };
  go(2);
  light.add(figure, { rooms, direct: false });
  const { low } = figure.userData.probe as ProbeSlot;
  light.update(rooms[0]!.group, 0);
  assert.ok(Math.abs(low.x - 1) < 1e-5 && low.w === 1);
  go(4.5);
  light.update(rooms[1]!.group, 0.3);
  assert.ok(low.x > 1.5 && low.x < 2.5, `mitten im Übergang ${low.x}`);
  light.update(rooms[1]!.group, 0.4); light.update(rooms[1]!.group, 0);
  assert.ok(Math.abs(low.x - 3) < 1e-5, `danach ${low.x}`);
  go(6, 5.9);
  light.update(rooms[1]!.group, 1);
  assert.equal(low.w, 0, "außerhalb des Grundrisses gilt Licht in Echtzeit");
});

test("FA-E-33: Springt ein Teil, gilt schon im selben Bild das Licht seines neuen Orts, auch wenn nur sein Träger bewegt wurde, und nur dann werden Weltmatrizen gerechnet", (t) => {
  // Links dunkel, rechts hell
  const probeData = [new Float32Array(8 * PROBE_WIDTH).map((_, i) => (i % PROBE_WIDTH < 3 && Math.floor(i / PROBE_WIDTH) % 2 ? 1 : 0))], group = new Group(), carrier = new Group(), part = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), new RoomMaterial()), light = createProbeLight();
  group.add(carrier.add(part)); carrier.position.set(4, 1, 1);
  light.add(part, { rooms: [{ group, file: { probes: { min: [0, 0, 0], count: [2, 2, 2], spacing: 4 }, doors: [], probeData }, mixer: { weights: () => [1], version: 0 } }], direct: false });
  light.update(group);
  const { low } = part.userData.probe as ProbeSlot;
  assert.ok(Math.abs(low.x - 1) < 1e-5, `vorher ${low.x}`);
  carrier.position.x = 0; // ohne `updateMatrixWorld`, das kommt im Spiel erst beim Zeichnen
  light.place(); light.update(group);
  assert.ok(Math.abs(low.x) < 1e-5, `nachher ${low.x}`);
  // Ohne Sprung und in unsichtbaren Räumen rechnet hier niemand Weltmatrizen.
  const computed = t.mock.method(part, "updateWorldMatrix").mock;
  light.update(group); light.update(group);
  assert.equal(computed.callCount(), 0, "ohne Sprung");
  group.visible = false; light.place(); light.update(group);
  assert.equal(computed.callCount(), 0, "unsichtbar");
  group.visible = true; light.place(); light.update(group);
  assert.equal(computed.callCount(), 1, "Sprung");
});
