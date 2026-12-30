// Staub beim Auflösen (FA-E-91): Formel der Flocken, Vorrat, Plätze und wann im Raum etwas fällt. Die Bühne ist echt, die Grafik fehlt.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AmbientLight, BoxGeometry, DepthTexture, Group, Mesh, MeshBasicNodeMaterial, Vector3, Vector4, type InstancedBufferGeometry, type Object3D } from "three/webgpu";
import { texture, uniform } from "three/tsl";
import { evalNode } from "../../../tools/lib/evalNode.ts";
import { createLibrary } from "../../materials/library.ts";
import { dressActor } from "../../world/dissolveActor.ts";
import type { DissolveStuff } from "../../world/dissolveSchema.ts";
import { createDissolves } from "../../world/dissolves.ts";
import type { Room3D } from "../../world/schema.ts";
import { createSeats } from "../../world/seats.ts";
import { finish } from "../../world/steps.ts";
import { body } from "../../world/testFigure.ts";
import { cloudsOf } from "./crumbClouds.ts";
import { coverAt, crumbAt, longest, MOST, placeOf, scatter, shareOut, spreadOf, surfaceOf, type Seed } from "./crumbField.ts";
import { crumbNode } from "./crumbs.ts";
import { createRandom } from "./emission.ts";
import { createRoomDust } from "./roomDust.ts";
import { createShading } from "./shading.ts";

const STAUB: DissolveStuff = { color: "#9a9186", dark: "#3b3630", cracks: { scale: 42, ahead: 0.4 }, edge: { width: 0.05, ragged: 0.07, plates: 0.25 }, dust: { perM2: 100, size: [0.002, 0.007], fall: 1.1, wind: [0.05, 0.03] }, cloud: 0.3 };
const SEC = 4, near = (found: number, wanted: number, what: string, by = 1e-5) => assert.ok(Math.abs(found - wanted) < by, `${what}: ${found} statt ${wanted}`);

/** Kiste (Kante 1 m) auf einem Tisch (Platte bei 0,8 m) in einem verschobenen, gedrehten Raum. `f1` löst sie halb auf, `f2` ganz. */
function crate({ entry = true, calm = (): boolean => false, perM2 = 100, hidden = false } = {}) {
  const library = createLibrary(), group = new Group(), box = new Group(), mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicNodeMaterial({ name: "mat:stein" })), table = new Mesh(new BoxGeometry(2, 0.1, 2), new MeshBasicNodeMaterial());
  group.position.set(5, 0, 2); group.rotation.y = 1; box.position.y = 1.3; table.position.y = 0.75; box.add(mesh); group.add(box, table); library.apply(box);
  const room = { id: "probe", parts: {}, dissolves: entry ? { kiste: { asset: "kiste", to: "staub", from: "oben", sec: SEC } } : {}, signals: entry ? Object.fromEntries([0.5, 1].map((share, i) => [`s${i}`, { when: { flag: `f${i + 1}` }, drives: [{ do: "dissolve", dissolve: "kiste", share }] }])) : {} } as unknown as Room3D;
  const look = { ...STAUB, dust: { ...STAUB.dust, perM2 } }, dissolves = createDissolves(room, new Map([["staub", look]]), { calm, base: group, node: () => undefined, asset: () => box, material: (name) => library.dissolving(name), changed() {} });
  group.visible = !hidden;
  const lights = [new AmbientLight(0xffffff, 1)], seat = createSeats().take("probe", "free"), dust = createRoomDust({ stage: { lights: () => lights, prepare: (o) => seat.prepare(o), seat: () => seat }, room: { id: "probe", group, dissolves }, shading: createShading(texture(new DepthTexture(4, 4))), amount: 1 });
  let time = 10;
  const sync = (flags: string[], snap = false) => dissolves.sync({ flags: new Set(flags), inventory: new Map() }, { snap });
  const wait = (sec: number) => { for (let i = 0; i < Math.round(sec * 50); i++) { time += 0.02; dissolves.apply(0.02); dust?.update(time); } };
  const flakes = () => group.children.find((o: Object3D) => o.name === "flocken") as Mesh | undefined, births = () => { const m = flakes()!; return Array.from({ length: (m.geometry as InstancedBufferGeometry).instanceCount }, (_, i) => new Vector4().fromBufferAttribute(m.geometry.getAttribute("aFrom") as never, i)).filter((b) => b.w < 1e8); };
  return { dissolves, dust, sync, wait, flakes, births, group, box, get time() { return time; } };
}

test("FA-E-91: Das Programm rechnet Ort, Weg und Deckung jeder Flocke genau wie die Rechnung ohne Grafik", () => {
  const random = createRandom(5), floor = 0.2;
  for (let i = 0; i < 60; i++) {
    const seed: Seed = [random(), random(), random(), random()], from = [random(), floor + 2 * random(), random()] as const, age = i * 0.23, step = Math.min(age, 1 / 30);
    const n = crumbNode(uniform(new Vector4(...from, 7)) as never, uniform(new Vector4(...seed)) as never, { dust: STAUB.dust, floor: uniform(floor) as never, spread: 0.3 }, uniform(7 + age) as never, uniform(7 + age - step) as never);
    const at = crumbAt(from, seed, { dust: STAUB.dust, floor, spread: 0.3 }, age), before = crumbAt(from, seed, { dust: STAUB.dust, floor, spread: 0.3 }, age - step), got = [...evalNode(n.at), ...evalNode(n.moved), ...evalNode(n.cover)];
    [...at, ...at.map((v, k) => v - before[k]!), coverAt(from[1] - floor, seed, STAUB.dust, age)].forEach((v, k) => near(got[k]!, v, `Flocke ${i}, Wert ${k}`));
  }
});

test("FA-E-91: Die Streuung richtet sich nach dem Ziel: an Figur und Kiste 0,3 m, an einer Hand wenige Zentimeter, nie weiter als ihr Wert", () => {
  assert.deepEqual([spreadOf(2.5), spreadOf(20)], [0.3, 0.3]);
  assert.ok(spreadOf(0.05) > 0.02 && spreadOf(0.05) < 0.06, String(spreadOf(0.05)));
  const random = createRandom(3), spread = spreadOf(0.05), calm = { ...STAUB.dust, wind: [0, 0] as [number, number] };
  for (let i = 0; i < 40; i++) { const [x, , z] = crumbAt([0, 1, 0], [random(), random(), random(), random()], { dust: calm, floor: 0, spread }, 9); assert.ok(Math.hypot(x, z) <= spread); }
});

test("FA-E-91: Eine Flocke fällt nur abwärts, bleibt auf dem Boden liegen und ist nach der längsten Zeit vergangen", () => {
  const random = createRandom(9);
  for (let i = 0; i < 40; i++) {
    const seed: Seed = [random(), random(), random(), random()], high = 2 * random(), y = (age: number) => crumbAt([0, high, 0], seed, { dust: STAUB.dust, floor: 0, spread: 0.3 }, age)[1];
    let last = y(0);
    near(last, high, "am Anfang");
    for (let t = 0.05; t < 6; t += 0.05) { const now = y(t); assert.ok(now <= last + 1e-9 && now >= 0, `Höhe ${now} nach ${last}`); last = now; }
    near(last, 0, "am Boden", 1e-3);
    assert.equal(coverAt(high, seed, STAUB.dust, longest(high, STAUB.dust)), 0);
    assert.equal(coverAt(high, seed, STAUB.dust, 1), 1);
  }
});

test("FA-E-91: Höchstens 12.000 Flocken je Raum mal Anteil der Stufe, alle Einträge gleich viel dünner", () => {
  assert.deepEqual(shareOut([1000, 500], 1), [1000, 500]);
  assert.deepEqual(shareOut([1000, 500], 0.4), [400, 200]);
  assert.deepEqual(shareOut([30000, 10000], 1), [9000, 3000]);
  assert.deepEqual(shareOut([30000, 10000], 0.4), [3600, 1200]);
  assert.equal(crate({ perM2: 1e5 }).flakes()!.geometry.getAttribute("aFrom").count, MOST);
  const { count, alive } = cloudsOf(500, 20, 1);
  assert.ok(count > alive && alive < 50, `${count} Wolken, ${alive} zugleich`);
});

test("FA-E-91: Die Plätze liegen auf der ganzen Fläche und lösen sich in der Reihenfolge der Front", () => {
  const { dissolves } = crate(), body = [...dissolves.dust[0]!.bodies][0]!, spots = scatter(surfaceOf(body), 600, createRandom(1));
  near(surfaceOf(body).area, 6, "Fläche");
  assert.ok(spots.every((s, i) => !i || s.level >= spots[i - 1]!.level));
  assert.ok(new Set(spots.map((s) => s.weights.map((w) => w.toFixed(2)).join())).size > 300, "auch mitten in großen Dreiecken");
  assert.ok(spots.every(({ weights }) => weights.every((w) => w >= 0) && Math.abs(weights[0] + weights[1] + weights[2] - 1) < 1e-9));
});

test("FA-E-91: Flocken entstehen, wo die Front gerade ist, und fallen bis zur Fläche unter dem Modell", () => {
  const { sync, wait, births, flakes, dust, time } = crate();
  assert.equal(flakes()!.visible, false);
  sync(["f2"]); wait(SEC * 0.45);
  const early = births();
  assert.ok(early.length > 50, `${early.length} Flocken`);
  assert.ok(early.every(({ x, y, z, w }) => Math.abs(x) < 0.51 && Math.abs(z) < 0.51 && y > 1 && w > time), "raumlokal und noch oben");
  wait(SEC * 0.6);
  const all = births();
  assert.equal(all.length, 600);
  assert.ok(Math.min(...all.map((b) => b.y)) < 0.85, "am Ende unten");
  assert.equal(flakes()!.visible, true);
  // Die letzten lösen sich knapp über dem Tisch: Läge der Boden bei 0, fielen sie noch 0,8 m und wären länger da
  wait(longest(0.2, STAUB.dust));
  assert.equal(flakes()!.visible, false);
  assert.ok(dust);
});

test("FA-E-91: Auch in einem nachgeladenen Raum, der beim Aufbau noch ausgeblendet ist, endet der Fall auf dem Tisch", () => {
  const { sync, wait, births, flakes, group } = crate({ hidden: true });
  group.visible = true;
  sync(["f2"]); wait(SEC * 1.05);
  assert.equal(births().length, 600);
  wait(longest(0.2, STAUB.dust));
  assert.equal(flakes()!.visible, false, "Der Weg endet bei 0,8 m, nicht am Boden darunter");
});

test("FA-E-91: Hält die Front auf halbem Weg, setzt sich der Staub trotzdem", () => {
  const { sync, wait, births, flakes } = crate();
  sync(["f1"]); wait(SEC);
  const half = births().length;
  assert.ok(half > 100 && half < 500, `${half}`);
  wait(12);
  assert.deepEqual([births().length, flakes()!.visible], [half, false]);
});

test("FA-E-91: Kein Staub nach dem Laden, dem Überspringen, bei „Bewegung verringern“ und in anderen Räumen", () => {
  const loaded = crate(); loaded.sync(["f2"], true); loaded.wait(1);
  assert.deepEqual([loaded.births().length, loaded.flakes()!.visible], [0, false], "geladen");
  const half = crate(); half.sync(["f1"], true); half.wait(1);
  assert.deepEqual([half.births().length, half.flakes()!.visible], [0, false], "halb geladen");
  half.sync(["f1", "f2"]); half.wait(1);
  assert.ok(half.births().length > 50 && half.births().every(({ y }) => y < 1.6), "danach nur, was noch fehlt");
  const skipped = crate(); skipped.sync(["f2"]); skipped.wait(2);
  assert.ok(skipped.births().length > 100);
  skipped.sync(["f2"], true); skipped.wait(0.02);
  assert.deepEqual([skipped.births().length, skipped.flakes()!.visible], [0, false], "übersprungen");
  let still = true;
  const calm = crate({ calm: () => still }); calm.sync(["f1"]); calm.wait(1); calm.sync(["f2"]); calm.wait(2);
  assert.deepEqual([calm.dissolves.levelOf("kiste"), calm.births().length, calm.flakes()!.visible], [1, 0, false], "ruhig");
  still = false;
  const turned = crate({ calm: () => still }); turned.sync(["f2"]); turned.wait(2); still = true; turned.wait(0.02);
  assert.deepEqual([turned.births().length, turned.flakes()!.visible], [0, false], "mittendrin ruhig gestellt");
  const away = crate(); away.sync(["f2"]); away.wait(2); away.group.visible = false; away.wait(0.02); away.group.visible = true; away.dust!.update(away.time);
  assert.equal(away.births().length, 0, "zurück im Raum");
});

test("FA-E-91: Noch einmal nach dem Löschen des Flags gibt es wieder gleich viel Staub", () => {
  const { sync, wait, births } = crate();
  sync(["f2"]); wait(SEC + 0.1); assert.equal(births().length, 600);
  sync([]); wait(0.02); assert.equal(births().length, 0);
  sync(["f2"]); wait(SEC + 0.1); assert.equal(births().length, 600);
});

test("FA-E-91: Was nicht zu sehen war, staubt nicht. Ein Raum ohne Eintrag bekommt nichts", () => {
  const hidden = crate(); hidden.box.visible = false; hidden.sync(["f2"]); hidden.wait(SEC + 0.5);
  assert.equal(hidden.births().length, 0);
  const none = crate({ entry: false });
  assert.deepEqual([none.dust, none.flakes()], [undefined, undefined]);
});

test("FA-E-91: Geht der Raum, hält der Platz kein Material mehr fest, auch der gemeinsame der Figuren nicht", () => {
  const { dissolves, group } = crate(), seats = createSeats(), own = seats.take("probe", "free"), shared = seats.take("shared", "free"), [entry] = dissolves.dust;
  const dust = [entry!, { ...entry!, def: { ...entry!.def, actor: "mann" } }], seat = (id: string) => (id === "shared" ? shared : own), before = group.children.length;
  const made = createRoomDust({ stage: { lights: () => [], prepare: (o, id) => seat(id).prepare(o), seat }, room: { id: "probe", group, dissolves: { ...dissolves, dust } }, shading: createShading(texture(new DepthTexture(4, 4))), amount: 1 })!;
  const flakes = group.children.slice(before).map((o) => (o as Mesh).material as MeshBasicNodeMaterial), versions = () => { own.setLights([]); shared.setLights([]); return flakes.map((m) => m.version); }, held = versions();
  assert.deepEqual(versions(), held.map((v) => v + 1), "beide Plätze kennen ihre Flocken");
  made.dispose();
  assert.deepEqual(versions(), held.map((v) => v + 1), "danach nicht mehr");
});

test("FA-E-91: Jedes Bild geht nur an die Grafik, was neu ist", () => {
  const { sync, wait, flakes, births } = crate(), born = flakes()!.geometry.getAttribute("aFrom") as unknown as { updateRanges: { start: number; count: number }[]; clearUpdateRanges(): void };
  sync(["f2"]); wait(1.5); born.clearUpdateRanges();
  const before = births().length;
  wait(0.1);
  assert.deepEqual(born.updateRanges, [{ start: before * 4, count: (births().length - before) * 4 }]);
});

test("FA-E-77: Der Staub einer Figur löst sich, wo der Körper in diesem Bild ist, nicht in der Ruhelage", () => {
  const { root } = body(), library = createLibrary();
  root.updateMatrixWorld(true); library.apply(root);
  const wear = finish(dressActor(root, { actor: "mann", to: "staub", from: "oben", sec: SEC }, STAUB, { material: (name) => library.dissolving(name), prepare() {} }));
  const spots = scatter(surfaceOf(wear.body!), 400, createRandom(2)), places = () => spots.map((s) => placeOf(s, new Vector3()));
  root.updateMatrixWorld(true);
  const rest = places();
  root.position.x = 3; root.getObjectByName("hips")!.rotation.z += 0.5; root.updateMatrixWorld(true);
  const moved = places().map((p, i) => p.sub(rest[i]!));
  assert.ok(moved.every((d) => d.x > 1.5), "alle gehen mit");
  assert.ok(moved.some((d) => Math.abs(d.x - 3) > 0.1 && Math.abs(d.z) < 1e-4), "auch mit der Drehung der Hüfte");
});
