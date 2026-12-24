import assert from "node:assert/strict";
import { test } from "node:test";
import { MATERIAL_NAMES } from "../../src/materials/names.ts";
import { worlds } from "../../src/world/testWorld.ts";
import { albedoOf, PASSES } from "./albedo.ts";
import { spawnSync } from "node:child_process";
import { buildAtlas, finishMap } from "./atlas.ts";
import { bakeRoom, lampsInWalls } from "./bake.ts";
import { buildSahBvh, createCaster } from "./bvh.ts";
import { halfMap } from "./atlas.ts";
import { createGather, noise, WIDE, type Ambient, type BakeLamp, type Gathered } from "./gather.ts";
import { cutMesh, placeIslands } from "./islands.ts";
import { movingNodes } from "./scene.ts";
import { ball, box, floor, testRoom } from "./testScene.ts";
import { encodeLight } from "./write.ts";

const DARK: Ambient = { sky: [0, 0, 0], ground: [0, 0, 0], floor: 0, reach: 2.5 };
const lamp = (more: Partial<BakeLamp>): BakeLamp => ({ name: "lampe", type: "point", position: [0, 0, 0], target: [0, -1, 0], color: [1, 1, 1], range: 0, decay: 2, cone: [0, 0], radius: 0, full: false, only: false, slot: 0, ...more });
const near = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a - b) <= share * b, `${what}: ${a.toFixed(4)}, erwartet ${b.toFixed(4)} ± ${share * 100} %`);
const OPTIONS = { rays: 128, soft: 4, cores: 2 };

test("FA-E-34: Der Baum findet dieselben Treffer wie die Suche über alle Dreiecke", () => {
  const n = 400, tri = Float32Array.from({ length: n * 9 }, (_, i) => noise(Math.floor(i / 9), i % 3) * 4 + noise(i, 9) * 0.9), fast = createCaster(buildSahBvh(tri));
  // Jedes Dreieck einzeln als eigener Baum ist die Suche ohne Baum.
  const each = Array.from({ length: n }, (_, i) => createCaster(buildSahBvh(tri.subarray(i * 9, i * 9 + 9))));
  let hits = 0;
  for (let r = 0; r < 1000; r++) {
    const o = [0, 1, 2].map((k) => noise(r, k + 20) * 5) as [number, number, number], d = [0, 1, 2].map((k) => noise(r, k + 30) - 0.5), l = Math.hypot(...d), [x, y, z] = d.map((v) => v / l) as [number, number, number];
    const all = each.map((c, id) => ({ id, t: c.nearest(...o, x, y, z, 50) ? c.t : Infinity })).sort((a, b) => a.t - b.t)[0]!, got = fast.nearest(...o, x, y, z, 50);
    assert.equal(got, all.t < Infinity); assert.equal(fast.any(...o, x, y, z, 50), got);
    if (got) { hits++; assert.equal(fast.id, all.id); assert.ok(Math.abs(fast.t - all.t) < 1e-4); }
  }
  assert.ok(hits > 200, `nur ${hits} Treffer, der Test prüft zu wenig`);
});

test("FA-E-34: Ein Raum, der überall L strahlt, gibt E = π · L", () => {
  const room = testRoom([{ geometry: box(3, 3, 3), inward: true, albedo: 1 }]), L = 0.7, count = room.knotCount * 3;
  const { gather } = createGather({ bvh: buildSahBvh(room.tri), albedo: room.albedo, knots: room.knots, coarse: new Uint8Array(room.lit), direct: new Float32Array(count).fill(Math.PI * L), indirect: new Float32Array(count), states: 0, lamps: [], ambient: { ...DARK, sky: [1, 1, 1], ground: [1, 1, 1], floor: 1 } });
  const wide = () => new Float32Array(WIDE), out: Gathered = { ambient: wide(), near: wide(), far: wide(), states: new Float32Array(0), inside: 0 };
  gather(0.4, -1.5, 0.2, 0, 1, 0, 512, 1, out);
  near(out.near[1]! + out.far[1]!, Math.PI * L, 0.02, "E");
  assert.ok(out.near[1]! > 0 && out.far[1]! > 0, "beide Entfernungen kommen vor");
  near(out.ambient[1]!, 1, 0.001, "Grundlicht ohne Verdeckung");
});

test("FA-E-34: In einer Kugel mit Albedo 0,5 ergeben die Abpraller die geometrische Reihe bis zum vierten", async () => {
  const room = testRoom([{ geometry: ball(2), inward: true }]), { layers } = await bakeRoom(room, [lamp({ color: [8, 8, 8] })], DARK, OPTIONS), E = 8 / 4;
  let sum = 0;
  for (let i = 0; i < room.knotCount; i++) sum += layers["ruhe-nah"][i * WIDE]! + layers["ruhe-fern"][i * WIDE]!;
  near(sum / room.knotCount, E * (0.5 + 0.25 + 0.125 + 0.0625), 0.03, "Summe der Abpraller");
});

test("FA-E-34: Eine ganz gebackene Lampe zählt direkt genau einmal dazu", async () => {
  const room = testRoom([{ geometry: ball(2), inward: true }]), { layers } = await bakeRoom(room, [lamp({ color: [8, 8, 8], full: true })], DARK, OPTIONS);
  let sum = 0;
  for (let i = 0; i < room.knotCount; i++) sum += layers["ruhe-nah"][i * WIDE]! + layers["ruhe-fern"][i * WIDE]!;
  near(sum / room.knotCount, 2 * (1 + 0.9375), 0.03, "direkt und Abpraller");
});

test("FA-E-34: Durch eine 8 cm dünne Wand kommt kein Licht", async () => {
  const room = testRoom([{ geometry: box(4, 3, 4, 8), at: [-2.04, 0, 0], inward: true }, { geometry: box(4, 3, 4, 8), at: [2.04, 0, 0], inward: true }]), { layers } = await bakeRoom(room, [lamp({ position: [-1, 0, 0], color: [10, 10, 10] })], DARK, OPTIONS);
  const most = (side: number) => Math.max(...room.points.map((p, i) => (p[0]! * side > 0 ? layers["ruhe-nah"][i * WIDE]! + layers["ruhe-fern"][i * WIDE]! : 0)));
  assert.ok(most(-1) > 1, "die helle Seite ist hell");
  assert.ok(most(1) < 0.01 * most(-1), `dunkle Seite ${most(1)}`);
});

test("FA-E-34: Eine Ecke, die im Nachbarteil steckt, bekommt das Licht der Fläche", async () => {
  const room = testRoom([{ geometry: floor(4, 4), albedo: 0.01 }, { geometry: box(0.5, 0.5, 0.5), at: [1, 0, 1], albedo: 0.01 }]), sun = lamp({ type: "sun", position: [0, 9, 0], full: true });
  const { layers, buried } = await bakeRoom(room, [sun], DARK, OPTIONS), i = room.points.findIndex((p) => p[0] === 1 && Math.abs(p[1]!) < 1e-6 && p[2] === 1 && p[4]! > 0.9);
  assert.ok(i >= 0 && buried > 0, "die Ecke steckt im Klotz");
  near(layers["ruhe-fern"][i * WIDE]!, 1, 0.1, "Ecke unter dem Klotz");
});

test("FA-E-34: Mit einem und mit mehreren Kernen entstehen dieselben Bytes", async () => {
  const room = testRoom([{ geometry: box(3, 3, 3, 4), inward: true }]), run = async (cores: number) => encodeLight(room, await bakeRoom(room, [lamp({ position: [0.5, 1, 0], radius: 0.2, full: true })], { ...DARK, sky: [0.3, 0.2, 0.4] }, { rays: 32, soft: 4, cores }));
  const one = await run(1), many = await run(5);
  assert.equal(one.json, many.json);
  assert.deepEqual(one.bin, many.bin);
});

test("FA-E-34: Eine Lampe in einer Wand wird gemeldet", () => {
  const room = testRoom([{ geometry: box(4, 3, 4), inward: true }, { geometry: box(0.5, 0.5, 0.5), at: [1, 0, 0] }]);
  assert.deepEqual(lampsInWalls(room, [lamp({ name: "frei" }), lamp({ name: "vermauert", position: [1, 0, 0] }), lamp({ name: "sonne", type: "sun", position: [1, 0, 0] })]), ["vermauert"]);
});

test("FA-E-34: Jedes Material, an dem Licht abprallt, hat eine Farbe", () => {
  for (const name of MATERIAL_NAMES) if (!PASSES.test(name)) assert.ok(albedoOf(name, 1).every((v) => v > 0 && v < 1), name);
  const [r, g, b] = albedoOf("ziegel", 1, 1);
  assert.ok(Math.abs(r - g) < 1e-9 && Math.abs(g - b) < 1e-9, "ganz entsättigt ist grau");
});

test("FA-E-34: Bewegtes und Umschaltbares ist nicht gebacken, aufgesetzte Teile schon", () => {
  const moving = movingNodes(worlds.get("werkstatt")!);
  for (const name of ["pivot:stempel", "part:presse-steht", "part:zahnrad-wand"]) assert.ok(moving.has(name), name);
  assert.ok(!moving.has("part:lager-umriss"), "Leuchten allein bewegt nichts");
});

test("FA-E-34: Die Richtung einer einzelnen Lampe steht im Licht, auch wenn sie flach einfällt", async () => {
  const room = testRoom([{ geometry: floor(4, 8), albedo: 0.01 }]), sun = lamp({ type: "sun", position: [9, 3, 0], target: [0, 0, 0], full: true }), { layers } = await bakeRoom(room, [sun], DARK, OPTIONS), i = room.points.findIndex((p) => p[0] === 0 && p[2] === 0), v = layers["ruhe-fern"].subarray(i * WIDE, i * WIDE + WIDE), l = Math.hypot(9, 3);
  near(v[3]! / v[6]!, 9 / l, 0.02, "Richtung x"); near(v[4]! / v[6]!, 3 / l, 0.02, "Richtung y");
  near(v[6]! * (3 / l), v[1]!, 0.02, "Leuchtdichte ohne Kosinus");
});

test("FA-E-34: Die Karte zeigt eine Schattenkante, die zwischen den Ecken untergeht", async () => {
  const room = testRoom([{ geometry: floor(4, 1), albedo: 0.01 }, { geometry: box(4, 0.5, 0.02), at: [0, 0.25, 0.3], albedo: 0.01 }]), sun = lamp({ type: "sun", position: [0, 5, 5], target: [0, 0, 0], full: true });
  Object.assign(room.receivers[0]!, { tris: 2 }); // nur der Boden
  const { map } = await bakeRoom(room, [sun], DARK, OPTIONS);
  assert.ok(map, "der Boden bekommt eine Karte");
  const { atlas: { texels, meshes: [mesh], size }, layers } = map, value = (z: number) => { let best = 0, least = Infinity; for (let i = 0; i < texels.at.length; i++) { const d = Math.hypot(texels.point[i * 3]! - 0.3, texels.point[i * 3 + 2]! - z); if (d < least) { least = d; best = texels.at[i]!; } } return layers["ruhe-fern"][best * WIDE + 1]!; };
  assert.ok(value(0.9) > 0.6 && value(-0.5) > 0.6 && value(0.1) < 0.02, `Licht ${value(0.9)}, Schatten ${value(0.1)}, Licht ${value(-0.5)}`);
  assert.ok(mesh!.source.every((v) => v < room.receivers[0]!.vertices) && mesh!.uv.every((v) => v >= 0 && v <= size));
});

test("FA-E-34: Was das Spiel zum Ausblenden zerschneidet, bekommt keine Karte", async () => {
  const room = testRoom([{ geometry: floor(4, 1), albedo: 0.01 }, { geometry: box(4, 0.5, 0.02), at: [0, 0.25, 0.3], albedo: 0.01 }]), sun = lamp({ type: "sun", position: [0, 5, 5], target: [0, 0, 0], full: true });
  Object.assign(room.receivers[0]!, { tris: 2, cut: true });
  assert.equal((await bakeRoom(room, [sun], DARK, OPTIONS)).map, undefined);
});

test("FA-E-34: Neu verbundene Ecken der Karte beschreiben dieselben Dreiecke", () => {
  const room = testRoom([{ geometry: box(1, 1, 1, 2) }]), { meshes: [m] } = buildAtlas(room, [{ receiver: 0, worth: 1 }], { size: 256, density: 40 })!;
  m!.index.forEach((v, i) => assert.equal(m!.source[v], room.corners[i]));
});

test("FA-E-34: Messpunkte geben in einem gleichmäßig hellen Raum überall denselben Wert ohne Richtung, eine Lampe zählt ein Viertel", async () => {
  const room = testRoom([{ geometry: box(3, 3, 3), inward: true, albedo: 0.01 }]), { probes } = await bakeRoom(room, [lamp({ position: [0, 1, 0], color: [4, 4, 4], full: true })], { ...DARK, sky: [1, 1, 1], ground: [1, 1, 1], floor: 1 }, OPTIONS), { count, min, spacing } = probes.grid;
  for (let p = 0; p * WIDE < probes.layers.grund.length; p++) { near(probes.layers.grund[p * WIDE]!, 1, 0.01, "Grundlicht"); assert.ok(Math.abs(probes.layers.grund[p * WIDE + 4]!) < 0.03, "keine Richtung"); }
  const at = (p: number) => [min[0] + (p % count[0]) * spacing, min[1] + (Math.floor(p / count[0]) % count[1]) * spacing, min[2] + Math.floor(p / count[0] / count[1]) * spacing] as const;
  const [x, y, z] = at(0), d = Math.hypot(x, y - 1, z);
  near(probes.direct["ruhe-fern"][0]!, 1 / d ** 2, 0.02, "direkte Lampe");
});

test("FA-E-34: Schaltbare Schichten zeigen zusammen genau das Licht, das ihre Lampen ohne Schicht hätten", async () => {
  const room = testRoom([{ geometry: box(3, 3, 3), inward: true, albedo: 0.5 }]), one = lamp({ position: [0.5, 0.8, 0], color: [4, 2, 1], full: true, radius: 0.1 }), two = lamp({ position: [-0.7, 0, 0.4], color: [1, 3, 5] });
  const options = { ...OPTIONS, map: [0] }, /* eine leere Schicht, damit beide Karten gleich aufgeteilt sind */ plain = await bakeRoom(room, [one, two], DARK, options, ["leer"]), split = await bakeRoom(room, [{ ...one, slot: 1 }, { ...two, slot: 2 }], DARK, options, ["glut", "lampe"]);
  assert.deepEqual(split.states.map((s) => s.name), ["glut", "lampe"]);
  const same = (want: Float32Array[], got: Float32Array[], what: string) => { for (let i = 0; i < want[0]!.length; i++) { const a = want.reduce((s, v) => s + v[i]!, 0), c = got.reduce((s, v) => s + v[i]!, 0); assert.ok(Math.abs(a - c) < 0.01 + 0.01 * Math.abs(a), `${what} ${i}: ${c} statt ${a}`); } };
  same([plain.layers["ruhe-nah"], plain.layers["ruhe-fern"]], split.states.map((s) => s.values), "Stützstelle");
  same([plain.map!.layers["ruhe-nah"], plain.map!.layers["ruhe-fern"]], split.states.map((s) => s.map!), "Bildpunkt");
  same([plain.probes.layers["ruhe-nah"], plain.probes.layers["ruhe-fern"], plain.probes.direct["ruhe-fern"]], split.states.map((s) => s.probes), "Messpunkt samt direktem Licht");
  assert.ok(split.layers["ruhe-nah"].every((v) => v === 0) && split.layers["ruhe-fern"].every((v) => v === 0), "in der Ruhe bleibt nichts zurück");
});

test("FA-E-34: Die halbe Karte mittelt nur belegte Bildpunkte und wächst um einen Punkt über den Rand", () => {
  const from = new Float32Array(64 * WIDE), put = (x: number, y: number, v: number) => from.fill(v, (y * 8 + x) * WIDE, (y * 8 + x + 1) * WIDE);
  put(2, 2, 4); put(3, 2, 2);
  const out = halfMap(8, from), at = (x: number, y: number) => out[(y * 4 + x) * WIDE]!;
  assert.deepEqual([at(1, 1), at(0, 1), at(2, 1), at(1, 0), at(1, 2), at(3, 1)], [3, 3, 3, 3, 3, 0]);
});

test("FA-E-34: Die Karte nimmt zuerst, was je Bildpunkt am meisten bringt, und lässt den Rest auf Werten je Ecke", () => {
  const room = testRoom([{ geometry: floor(4, 1) }, { geometry: floor(4, 1), at: [0, 1, 0] }, { geometry: floor(1, 1), at: [0, 2, 0] }]), one = room.receivers[0]!, asked: string[] = [];
  room.receivers = [{ ...one, tris: 2 }, { ...one, first: 2, tris: 2 }, { ...one, first: 4, tris: 2 }];
  const list = [{ receiver: 0, worth: 1 }, { receiver: 1, worth: 2 }, { receiver: 2, worth: 1 }], got = buildAtlas(room, list, { size: 128, begin: (what) => asked.push(what) })!;
  assert.deepEqual(got.meshes.map((m) => m.receiver), [2, 1]);
  assert.equal(asked.length, 4, "jedes Netz wird genau einmal zerlegt, dann gelegt");
  assert.equal(buildAtlas(room, list, { size: 8 }), undefined, "passt gar nichts, gibt es keine Karte");
});

test("FA-E-34: Tausende Inseln liegen in unter fünf Sekunden ohne Überschneidung im Quadrat", () => {
  const n = 12000, size = Float32Array.from({ length: n * 2 }, (_, i) => 0.02 + noise(i, 4) ** 6), start = performance.now(), place = placeIslands(size, 10, 2.5, 1024)!, even = placeIslands(size, 9, 2.5, 1024, 2)!;
  assert.ok(place && even && performance.now() - start < 5000);
  assert.ok([...even.x, ...even.y].every((v) => v % 2 === 0), "für die halbe Karte liegt jede Insel auf geraden Bildpunkten");
  const used = new Uint8Array(1024 * 1024);
  for (let i = 0; i < n; i++) {
    const side = [size[i * 2]!, size[i * 2 + 1]!].map((v) => Math.ceil(v * 10 + 5)), [w, h] = place.turned[i] ? [side[1]!, side[0]!] : [side[0]!, side[1]!];
    for (let y = place.y[i]!; y < place.y[i]! + h; y++) for (let x = place.x[i]!; x < place.x[i]! + w; x++) { assert.ok(x < 1024 && y < 1024); if (used[y * 1024 + x]++) assert.fail(`Insel ${i} überschneidet eine andere`); }
  }
});

test("FA-E-34: Eine zerlegte Kugel behält ihre Maße, je Insel in Metern ab der Ecke", () => {
  const g = ball(1), index = Uint32Array.from({ length: g.getAttribute("position").count }, (_, i) => i), P = g.getAttribute("position").array as Float32Array, cut = cutMesh(P, g.getAttribute("normal").array as Float32Array, index)!;
  assert.ok(cut.at.every((v) => v >= 0));
  let flat = 0;
  for (let t = 0; t < cut.index.length; t += 3) { const [a, b, c] = [cut.index[t]! * 2, cut.index[t + 1]! * 2, cut.index[t + 2]! * 2], A = cut.at; flat += Math.abs((A[b]! - A[a]!) * (A[c + 1]! - A[a + 1]!) - (A[c]! - A[a]!) * (A[b + 1]! - A[a + 1]!)) / 2; }
  near(flat, 4 * Math.PI, 0.02, "Fläche");
});

test("FA-E-34: Verdeckte Bildpunkte füllen sich aus ihrer Insel, eine ganz verdeckte bleibt leer", () => {
  const at = Uint32Array.of(0, 1, 2, 3, 6, 7), chart = Int32Array.of(0, 0, 0, 0, 1, 1), values = new Float32Array(6 * WIDE).fill(9);
  values.fill(2, 0, WIDE);
  const out = finishMap({ size: 8, texels: { at, chart, point: values, normal: values } }, values, Uint8Array.of(0, 1, 1, 1, 1, 1));
  assert.deepEqual([0, 1, 2, 3, 6, 7].map((k) => out[k * WIDE]), [2, 2, 2, 2, 0, 0]);
});

test("FA-E-34: Kommt ein Schritt nicht voran, endet der Lauf mit einer Meldung, auch wenn der Hauptfaden steht", () => {
  const code = 'import { startWatch } from "./tools/licht/watch.ts"; const w = startWatch("galerie"); w.begin("Karte aufteilen, statue", 0.5); await new Promise((r) => setTimeout(r, 300)); for (;;);';
  const { status, signal, stderr } = spawnSync(process.execPath, ["--import", "./tools/lib/alias.mjs", "--input-type=module", "-e", code], { encoding: "utf8", timeout: 20000 });
  assert.ok(status !== 0 && signal !== "SIGTERM", "beendet sich selbst"); assert.match(stderr, /licht\.stuck: „galerie“ kommt seit 0\.5 s nicht über „Karte aufteilen, statue“ hinaus/);
});
