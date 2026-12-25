import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, BufferAttribute, BufferGeometry, InstancedMesh, Mesh, MeshBasicMaterial, SphereGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FAR, facetsOf, MAX_FACETS } from "./facets.ts";
import { createLibrary } from "./library.ts";

const box = new BoxGeometry(0.1, 0.2, 0.06), named = () => Object.assign(new MeshBasicMaterial(), { name: "mat:glas-splitter" });
const load = (geometry: BufferGeometry) => createLibrary().apply(new Mesh(geometry, named()));

test("FA-E-33: Splitter: Ein Quader ergibt sechs Ebenen, die übrigen Plätze trifft kein Blick", () => {
  const { planes, count, root } = facetsOf(new Mesh(box));
  assert.equal(count, 6);
  assert.equal(planes.length, MAX_FACETS);
  assert.deepEqual(planes.slice(0, 6).map(({ w }) => Math.round(w * 1000)).sort((a, b) => a - b), [30, 30, 50, 50, 100, 100]);
  assert.deepEqual(planes.slice(6).map((p) => p.toArray()), Array.from({ length: MAX_FACETS - 6 }, () => [0, 0, 0, 1]));
  assert.ok(Math.abs(root.y + 0.1) < 1e-6);
});

test("FA-E-33: Splitter: Entartete Dreiecke geben keine Fläche und kein NaN", () => {
  const point = new BufferGeometry();
  point.setAttribute("position", new BufferAttribute(new Float32Array(18), 3));
  const plain = box.clone().toNonIndexed(); plain.deleteAttribute("normal"); plain.deleteAttribute("uv");
  const { planes, count } = facetsOf(new Mesh(mergeGeometries([plain, point])));
  assert.equal(count, 6);
  assert.ok(planes.every((p) => p.toArray().every(Number.isFinite)));
});

test("FA-E-33: Splitter: Zu viele Flächen und Körper mit Einbuchtung brechen beim Laden mit asset.facets ab", () => {
  assert.doesNotThrow(() => load(box));
  assert.throws(() => load(new SphereGeometry(0.1, 9, 4)), /asset\.facets: Der Kristall hat 36 Flächen/);
  assert.throws(() => load(mergeGeometries([box, box.clone().rotateZ(0.6)])), /asset\.facets: Der Kristall ist nicht konvex/);
});

/** Quader ohne die genannten Seiten: 0 rechts, 1 links, 2 oben, 3 unten, 4 vorn, 5 hinten. */
const without = (...sides: number[]): BufferGeometry => {
  const g = box.clone(), index = [...g.index!.array];
  g.setIndex(index.filter((_, i) => !sides.includes(Math.floor(i / 6))));
  return g;
};

test("FA-E-33: Splitter: Offene Körper brechen beim Laden mit asset.facets ab, auch wenn sich zwei Löcher gegenüberliegen", () => {
  assert.throws(() => load(without(3)), /asset\.facets: Der Kristall ist nicht geschlossen/);
  assert.throws(() => load(without(2, 3)), /asset\.facets: Der Kristall ist nicht geschlossen/);
});

test("FA-E-33: Splitter: Größer, als der Blick im Inneren läuft, darf kein Körper sein", () => {
  const cube = (diagonal: number) => { const side = diagonal / Math.sqrt(3); return new BoxGeometry(side, side, side); };
  assert.doesNotThrow(() => load(cube(FAR - 0.01)));
  assert.throws(() => load(cube(FAR + 0.01)), /asset\.facets: Der Kristall misst 0\.61 m/);
  assert.throws(() => load(new BoxGeometry(2, 2, 2)), /asset\.facets: Der Kristall misst 3\.46 m/);
});

test("FA-E-33: Splitter: Instanzen brechen beim Laden mit asset.facets ab, das Material kennt ihre Lage nicht", () => {
  assert.throws(() => createLibrary().apply(new InstancedMesh(box, named(), 2)), /asset\.facets: .*Instanz/);
});
