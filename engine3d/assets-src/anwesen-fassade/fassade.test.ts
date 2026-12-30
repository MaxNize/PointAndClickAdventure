import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { type BufferGeometry, type Mesh, type Object3D, PerspectiveCamera, Vector3 } from "three";
import { METERS_PER_UNIT } from "../../src/world/roomShape.ts";
import { createKit } from "../kit/index.ts";
import def from "./index.ts";
import { AXES, FRONT, PANE, POST, WINDOWS, YEW } from "./plan.ts";
import { LAYERS } from "./flakes.ts";
import { shine } from "./window.ts";

const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../../kapitel2/world3d/anwesen/${name}.json`, import.meta.url), "utf8"));
const root = await def.build(createKit(def.id).kit) as Object3D, meshes: Mesh[] = [];
root.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
const colors = (g: BufferGeometry, from = 0, count = g.attributes.position!.count) => Array.from({ length: count }, (_, i) => [0, 1, 2].map((k) => g.attributes.color!.array[(from + i) * 4 + k]!) as [number, number, number]);
/** Netze in der Reihenfolge aus index.ts */
const [sky, ground, , , , , , , panes] = meshes.map((m) => m.geometry);

const [start, end] = read("szenen").scenes["s3w20-fassade"].shots[0].path as { position: number[]; target: number[]; fov: number }[];
/** Ort der Front im Bild: −1 bis 1 in x und y. Die Fassade steht bei (6, −30). */
function seen(pose: { position: number[]; target: number[]; fov: number }): (x: number, y: number, z: number) => Vector3 {
  const camera = new PerspectiveCamera(pose.fov, 16 / 9, 0.1, 200);
  camera.position.set(...(pose.position as [number, number, number])); camera.lookAt(...(pose.target as [number, number, number])); camera.updateMatrixWorld();
  return (x, y, z) => new Vector3(6 + x, y, -30 + z).project(camera);
}

test("FA-E-32 Die Front hat zwanzig Fenster, spiegelgleich, und alle sind dasselbe Bild", () => {
  const one = shine(), n = one.attributes.position!.count, own = JSON.stringify(colors(one));
  assert.equal(WINDOWS.length, 20);
  assert.deepEqual([...AXES], AXES.map((x) => 0 - x).reverse());
  assert.equal(panes!.attributes.position!.count, 20 * n);
  for (let i = 0; i < 20; i++) assert.equal(JSON.stringify(colors(panes!, i * n, n)), own, `Fenster ${i}`);
});

test("FA-E-32 Alles ist gemaltes Licht, die Fenster sind warm, Schnee und Himmel kühl", () => {
  for (const m of meshes) assert.equal((m.material as { name: string }).name, "mat:bild");
  assert.ok(colors(panes!).every(([r, , b]) => r >= b));
  // Kein Gelbgrün: Grün liegt überall deutlich unter Rot, außer in der fast weißen Flamme.
  assert.ok(colors(panes!).every(([r, g]) => r < 60 || g < r * 0.96 || g > 235));
  assert.ok(colors(sky!).every(([r, g, b]) => b > g && g > r));
  // Fern vom warmen Schein bleibt der Schnee blaugrau.
  const p = ground!.attributes.position!, far = colors(ground!).filter((_, i) => p.getZ(i) > 14);
  assert.ok(far.length > 500 && far.every(([r, g, b]) => b > g && g > r));
});

test("FA-E-37 Die Fahrt geht gerade zu, alle Fenster bleiben im Bild und nichts steht davor", () => {
  assert.deepEqual([start!.position[0], end!.position[0], start!.position[1], start!.fov], [6, 6, end!.position[1], end!.fov]);
  assert.deepEqual(start!.target, end!.target);
  for (const pose of [start!, end!]) {
    const at = seen(pose), inner = at(POST.x - POST.half - 0.1, 0, POST.z).x;
    for (const [x, y] of WINDOWS) for (const s of [-1, 1]) {
      const p = at(x + s * PANE.half, y + s * PANE.tall, FRONT.face);
      assert.ok(Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98, `Fenster ${x}/${y} im Bild`);
      assert.ok(Math.abs(p.x) < inner, `Torpfosten vor Fenster ${x}/${y}`);
    }
    for (const z of YEW.z) assert.ok(at(YEW.x, YEW.high + 0.1, z).y < at(4, 2.2 - PANE.tall, FRONT.face).y, `Eibe bei ${z} vor einem Fenster`);
  }
  assert.ok(seen(start!)(POST.x - POST.half, 1.8, POST.z).x < 0.9, "Torpfosten zu Beginn im Bild");
});

test("FA-E-37 Die gemalten Flocken fallen gerade und ohne sichtbaren Rücksprung, keine kommt der Kamera zu nah", () => {
  const clips = def.clips!(undefined as never, undefined as never) as { duration: number; tracks: { values: ArrayLike<number> }[] }[], camera = end!.position[2]! + 30;
  LAYERS.forEach(({ high, fall, z }, k) => {
    assert.deepEqual([...Array.from(clips[k]!.tracks[0]!.values)], [0, 0, 0, 0, -high, 0]);
    assert.ok(Math.abs(clips[k]!.duration * fall - high) < 1e-6 && z[1] < camera - 1.5);
    const p = meshes.at(k - LAYERS.length)!.geometry.attributes.position!, half = p.count / 2;
    // Jede Flocke steht ein zweites Mal genau eine Musterhöhe darüber.
    const low = new Set<string>(), key = (i: number, down: number) => [p.getX(i), p.getY(i) - down, p.getZ(i)].map((v) => v.toFixed(3)).join();
    for (let i = 0; i < p.count; i++) low.add(key(i, 0));
    let twins = 0; for (let i = 0; i < p.count; i++) twins += Number(low.has(key(i, high)));
    assert.ok(twins >= half * 0.98, `Schicht ${k}`);
  });
});

test("FA-E-37 Es schneit senkrecht, nur draußen und nur bis zur Begrüßung", () => {
  const { emitters, signals } = read("effekte") as { emitters: Record<string, { area: [number, number][]; wind?: number[] }>; signals: { schnee: { when: unknown; drives: { emitter: string }[] } } };
  assert.deepEqual(signals.schnee.when, { not: { flag: "k2.anwesen.begruesst" } });
  assert.deepEqual(signals.schnee.drives.map((d) => d.emitter).sort(), Object.keys(emitters).sort());
  for (const [id, { area, wind }] of Object.entries(emitters)) {
    assert.equal(wind, undefined, id);
    assert.ok(area[1]![1] * METERS_PER_UNIT < end!.position[2]! + 3, `${id} fällt vor dem Salon`);
    assert.ok(area[1]![1] < 0, `${id} fällt nicht im Salon`);
  }
});
