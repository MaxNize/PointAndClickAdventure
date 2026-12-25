// Vorplatz ohne Grafik: Gekürzt ist nur, was keine Kamera sieht, und die Zahl der Dreiecke bleibt unter ihrer Grenze.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, Vector3, type BufferGeometry } from "three/webgpu";
import { lookAt, RIDE } from "../opening/ride.ts";
import { createCartDetail, layered } from "./cart.ts";
import { groundMap } from "./maps.ts";
import { createPieces, EYES, surface, visible } from "./pieces.ts";
import { heightAt, type V3 } from "./plan.ts";
import { sources } from "./scenery.ts";
import { terrain } from "./shapes.ts";
import { bladesOf, createLawn, FULL, levelOf, LEVELS, shareAt, tiles } from "./turf.ts";

type Look = { position: V3; target: V3; fov: number };
const read = (file: string) => JSON.parse(fs.readFileSync(new URL(`../../../hauptspiel/world3d/vorplatz/${file}`, import.meta.url), "utf8")) as Record<string, never>;
/** Alle Ansichten aus einer Datei, egal wie tief sie darin stehen */
const looksIn = (v: unknown): Look[] => (typeof v !== "object" || v === null ? [] : "position" in v && "target" in v ? [v as Look] : Object.values(v).flatMap(looksIn));
const standard = (read("base.json") as unknown as { cameras: { standard: Look & { follow: { center: number; deadZone: number; factor: number } } } }).cameras.standard;
/** Folgekamera an beiden Enden des Platzes, 1600 Einheiten sind 16 m */
const ends = [0, 16].map((x): Look => { const { center, deadZone, factor } = standard.follow, off = Math.sign(x - 8 - center) * Math.max(0, Math.abs(x - 8 - center) - deadZone) * factor, [px, py, pz] = standard.position, [tx, ty, tz] = standard.target; return { position: [px + off, py, pz], target: [tx + off, ty, tz], fov: standard.fov }; });
const farewell = looksIn(read("szenen.json")), ride = Array.from({ length: 109 }, (_, i): Look => lookAt((i / 108) * RIDE.marks.end));
const camera = new PerspectiveCamera(30, 16 / 9, 0.1, 1200);
const aim = ({ position, target, fov }: Look) => { camera.position.set(...position); camera.lookAt(...target); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); return camera; };
const size = (g: BufferGeometry) => (g.index ?? g.attributes.position!).count / 3;

const all = sources(), scenery = createPieces(Object.values(all), new MeshBasicNodeMaterial()), lawn = createLawn(tiles(groundMap()));
const count = (look: Look) => { scenery.look(aim(look)); const { seen } = lawn(camera); return { fest: scenery.meshes.reduce((n, m) => n + (m.visible ? size(m.geometry) : 0), 0), gras: seen.reduce((n, { level }) => n + bladesOf(LEVELS[level]!) * (LEVELS[level]!.segments * 2 - 1), 0) }; };

test("FA-E-45: Jede Kamera des Vorplatzes steht in dem Kasten, für den gekürzt wurde", () => {
  assert.ok(farewell.length >= 15, `${farewell.length} Ansichten im Abschied`);
  for (const { position } of [...ride, ...ends, ...farewell]) position.forEach((v, k) => assert.ok(v > EYES.low[k]! && v < EYES.high[k]!, `${position} liegt außerhalb`));
});

test("FA-E-45: Weg fällt nur, was jeder Kamera den Rücken zeigt oder im Boden steckt", () => {
  const at = new Vector3(), eyes = [...ride, ...ends, ...farewell].filter((_, i) => i % 6 === 0);
  for (const [name, source] of Object.entries(all)) {
    const { geometry: g, soil } = source, p = g.attributes.position!, index = g.index, kept = new Set<number>(), height = soil && surface(soil), left = visible(source);
    for (let i = 0; i < left.length; i += 3) kept.add(left[i]! * 1e6 + left[i + 1]!);
    const total = size(g), corner = (i: number) => (index ? index.getX(i) : i), [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < total; i += 7) {
      const ids = [0, 1, 2].map((k) => corner(i * 3 + k));
      if (kept.has(ids[0]! * 1e6 + ids[1]!)) continue;
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, ids[k]!));
      if (height && [a, b, c].every((v) => v.y < height(v.x, v.z))) continue;
      const normal = b.clone().sub(a).cross(c.clone().sub(a));
      for (const { position } of eyes) assert.ok(normal.dot(at.set(...position).sub(a)) <= 1e-6, `${name}: Dreieck ${i} wäre von ${position} zu sehen`);
    }
    assert.ok(left.length / 3 < total, name);
  }
});

test("FA-E-45: Der gezeichnete Boden trifft an seinen Ecken die Landschaft, dazwischen seine Dreiecke", () => {
  const height = surface(terrain());
  for (const [x, z] of [[4, 2], [-20, -5.5], [30, 0.5]] as const) assert.ok(Math.abs(height(x, z) - heightAt(x, z)) < 1e-4);
  const half = (heightAt(12, 6) + heightAt(14, 6)) / 2;
  assert.ok(Math.abs(height(13, 6) - half) < 1e-4);
});

test("FA-E-45: Kein Stück verschwindet, solange eine seiner Ecken im Bild ist", () => {
  const at = new Vector3();
  let seen = 0;
  for (const look of [...ride.filter((_, i) => i % 9 === 0), ...ends, ...farewell.slice(0, 4)]) {
    scenery.look(aim(look));
    for (const { geometry, visible: shown } of scenery.meshes) {
      const p = geometry.attributes.position!, { index } = geometry;
      if (shown) { seen++; continue; }
      for (let i = 0; i < (index ?? p).count; i += 5) { at.fromBufferAttribute(p, index ? index.getX(i) : i).project(camera); assert.ok(Math.abs(at.x) > 1 || Math.abs(at.y) > 1 || Math.abs(at.z) > 1, `Ecke im Bild bei ${look.position}`); }
    }
  }
  assert.ok(seen > 0);
});

test("FA-E-45: Jede Stufe des Grases rechnet alle Halme, die an ihrem nahen Rand noch stehen", () => {
  for (const m of [0, 3, 5.5, 6.9, 7, 12, 39, 64, 250]) for (const low of [true, false]) {
    const level = LEVELS[levelOf(m, low)]!;
    assert.ok(m >= level.from && m < level.to && bladesOf(level) >= FULL * shareAt(m), `${m} m`);
    assert.ok(low || !level.low);
  }
});

test("FA-E-45: Das grobe Gefährt nutzt dieselben Ecken, wirft überall Schatten und gilt nur aus der Ferne", () => {
  const g = new BoxGeometry(1, 1, 1, 200, 200, 1); g.clearGroups();
  const before = [...g.index!.array], sun = new Vector3(0, 0, 1), { index, ranges } = layered(g.attributes.position!.array, before, sun);
  assert.deepEqual([...index.subarray(0, ranges.full)], before);
  assert.ok(ranges.coarse < ranges.full / 3 && ranges.shadow < ranges.coarse && ranges.shadow > 0);
  const free = layered(g.attributes.position!.array, before).ranges;
  assert.equal(free.shadow, free.coarse);
  const material = new MeshBasicNodeMaterial(), mesh = new Mesh(g, material), root = new Group().add(mesh);
  mesh.castShadow = true;
  const detail = createCartDetail(root, ""), pass = (f: unknown) => (f as () => void)();
  detail.look(aim({ position: [0, 0, 5], target: [0, 0, 0], fov: 30 }));
  assert.deepEqual({ ...g.drawRange }, { start: 0, count: before.length });
  pass(mesh.onBeforeShadow);
  assert.equal(g.drawRange.start, before.length);
  pass(mesh.onAfterShadow);
  assert.deepEqual({ ...g.drawRange }, { start: 0, count: before.length });
  detail.look(aim({ position: [0, 0, 200], target: [0, 0, 0], fov: 30 }));
  assert.ok(g.drawRange.start === before.length && g.drawRange.count < before.length / 3);
});

/** Kulisse und Gras zusammen, dazu kommen Gefährt, Figuren und Schatten (Messung im Spiel: docs/eroeffnung.md). Unter dem Zitat ist die Brennweite lang und mehr Gras im Bild. */
const LIMITS = { fern: 950_000, platz: 740_000 };
test("FA-E-45: Kulisse und Gras bleiben in Fahrt, Abschied und freiem Spiel unter ihrer Grenze", () => {
  const most = (looks: readonly Look[]) => Math.max(...looks.map((look) => { const { fest, gras } = count(look); return fest + gras; })), far = ride.filter(({ position }) => position[2] > 60);
  assert.ok(far.length > 20 && most(far) <= LIMITS.fern, `${most(far)} auf der Anfahrt`);
  const near = [...ride.filter((look) => !far.includes(look)), ...ends, ...farewell];
  assert.ok(most(near) <= LIMITS.platz, `${most(near)} auf dem Platz`);
});
