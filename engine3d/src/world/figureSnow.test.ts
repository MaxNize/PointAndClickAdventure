import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BoxGeometry, Group, Mesh, Skeleton, SkinnedMesh, type Material } from "three/webgpu";
import { createLibrary } from "../materials/library.ts";
import type { MaterialName } from "../materials/names.ts";
import { SNOW_BED } from "../materials/snowBed.ts";
import { createFigureSnow, snowyFigures } from "./figureSnow.ts";
import { finish } from "./steps.ts";

const WEARS = { haar: "figur-haar", bluse: "figur-stoff", muetze: "figur-leder", mantel: "figur-hell" }, NEVER = { gesicht: "figur-gesicht", hand: "figur-haut", schleppe: "figur-schleier", stein: "figur-glanz", augen: "leuchten-figur", brille: "glas", "augen-fremd": "figur" };
function figure() {
  const root = new Group(), library = createLibrary(), all = Object.entries({ ...WEARS, ...NEVER }).map(([name, material]) => { const mesh = new Mesh(new BoxGeometry(), library.get(material as MaterialName)); mesh.name = name; root.add(mesh); return mesh; });
  const snow = createFigureSnow(root, library); finish(snow.lay());
  return { snow, materials: () => Object.fromEntries(all.map((m) => [m.name, (m.material as Material).name])), all };
}

test("FA-E-82: Ohne Schnee behält jedes Netz der Figur sein Material, mit Schnee wechseln nur Haar, Stoff und Leder", () => {
  const { snow, materials, all } = figure(), before = all.map((m) => m.material), plain = materials();
  assert.deepEqual(plain, { ...WEARS, ...NEVER });
  snow.set(0);
  assert.deepEqual(all.map((m) => m.material), before);
  snow.set(0.5);
  assert.deepEqual(materials(), { ...plain, ...Object.fromEntries(Object.entries(WEARS).map(([mesh, name]) => [mesh, `${name}-schnee`])) });
  assert.deepEqual(all.map((m) => m.userData.snow as number | undefined), all.map((m) => (m.name in WEARS ? 0.5 : undefined)));
  assert.deepEqual(all.map((m) => m.geometry.hasAttribute(SNOW_BED)), all.map((m) => m.name in WEARS && m.name !== "haar")); // Haar liest schon acht Werte je Ecke
  snow.set(7); assert.equal(snow.amount, 1);
  snow.clear();
  assert.ok(all.every((m, i) => m.material === before[i] && m.userData.snow === undefined)); assert.equal(snow.amount, 0);
});

test("FA-E-82: Wer in den Raum gehört, trägt die Fassung mit Schnee von Anfang an und behält sie, noch ohne welchen", () => {
  const { snow, materials, all } = figure(), worn = { ...WEARS, ...NEVER, ...Object.fromEntries(Object.entries(WEARS).map(([mesh, name]) => [mesh, `${name}-schnee`])) };
  snow.prepare(true);
  assert.deepEqual(materials(), worn); assert.equal(snow.amount, 0); assert.ok(all.every((m) => !m.userData.snow));
  snow.set(0.5); snow.clear();
  assert.deepEqual(materials(), worn); assert.ok(all.every((m) => !m.userData.snow));
});

test("FA-E-82: Wo Schnee liegen kann, entsteht je Schritt höchstens an einem Netz und nur einmal, damit beim Laden kein Bild lange wartet", () => {
  const root = new Group(), library = createLibrary(), shapes = Array.from({ length: 4 }, () => new BoxGeometry()), beds = () => shapes.filter((g) => g.hasAttribute(SNOW_BED)).length;
  for (const g of shapes) root.add(new Mesh(g, library.get("figur-stoff")));
  const steps = createFigureSnow(root, library).lay(); let before = beds(), step = steps.next();
  assert.equal(before, 0); assert.equal(beds(), 0, "der Körper für sich");
  while (!step.done) { step = steps.next(); assert.ok(beds() - before <= 1); before = beds(); }
  assert.equal(beds(), shapes.length);
  assert.equal([...createFigureSnow(root, library).lay()].length, 1, "ein zweiter Körper mit denselben Netzen rechnet nichts mehr");
});

test("FA-E-82: Die Spielfigur behält ihr Material, bis Schnee liegt. Ausgeblendete Zwillinge halten die andere Fassung bereit", () => {
  const root = new Group(), library = createLibrary(), mesh = new SkinnedMesh(new BoxGeometry(), library.get("figur-stoff")), skeleton = new Skeleton([new Bone()]);
  mesh.bind(skeleton); root.add(mesh);
  const snow = createFigureSnow(root, library);
  snow.prepare(false); snow.prepare(false);
  const [, twin, ...more] = root.children as SkinnedMesh[];
  assert.ok(twin && !more.length); assert.equal(twin.visible, false); assert.equal(twin.geometry, mesh.geometry); assert.equal(twin.skeleton, skeleton);
  assert.equal(mesh.material, library.get("figur-stoff")); assert.equal(twin.material, library.settled("figur-stoff"));
  snow.set(0.5); assert.equal(mesh.material, twin.material); assert.equal(twin.visible, false);
});

test("FA-E-82: Schnee tragen kann nur, wer einen Raum mit „figures“ betritt. Ohne solchen Raum bereitet das Spiel nichts vor", () => {
  const world = (figures?: number) => ({ emitters: { schnee: { effect: "snow" as const, node: "emit:x", rate: 1, ...(figures === undefined ? {} : { figures }) } } }), rooms = new Map(["hof", "saal"].map((id) => [id, { def: { characters: [{ character: `gast-${id}` }] } }])) as unknown as Parameters<typeof snowyFigures>[1]["rooms"];
  assert.deepEqual([...snowyFigures(new Map([["hof", world(0.5)], ["saal", world()]]), { rooms }, ["vita"])], ["vita", "gast-hof"]);
  assert.equal(snowyFigures(new Map([["hof", world(0)], ["saal", world()]]), { rooms }, ["vita"]).size, 0);
});
